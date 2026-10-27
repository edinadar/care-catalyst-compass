import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { CaseStatusChart, ReadinessCategoryChart } from "@/components/care/charts";
import { Disclaimer } from "@/components/care/badges";
import { allValidationsQuery, casesQuery, checklistsQuery } from "@/lib/queries";
import { evaluateChecklist, type DocStatus } from "@/lib/readiness";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — ClaimRight AI" },
      { name: "description", content: "Case status and document-readiness trends across your visible cases." },
      { property: "og:title", content: "Analytics — ClaimRight AI" },
      { property: "og:description", content: "Case and document readiness analytics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(casesQuery),
      context.queryClient.ensureQueryData(allValidationsQuery),
      context.queryClient.ensureQueryData(checklistsQuery),
    ]),
  component: Analytics,
});

function Analytics() {
  const { data: cases } = useSuspenseQuery(casesQuery);
  const { data: validations } = useSuspenseQuery(allValidationsQuery);
  const { data: lists } = useSuspenseQuery(checklistsQuery);

  const rows = cases.flatMap((c) => {
    const items = [...new Map(lists.filter((l) => [c.hospital, c.insurer, c.tpa].includes(l.entity_name)).flatMap((l) => l.checklist_items).map((i) => [i.doc_type, i])).values()];
    return evaluateChecklist(items, validations.filter((v) => v.case_id === c.id) as never);
  });
  const avg = cases.length ? Math.round(cases.reduce((s, c) => s + c.readiness_score, 0) / cases.length) : 0;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">Analytics</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4 shadow-card"><p className="text-sm text-muted-foreground">Visible cases</p><p className="font-display text-3xl font-bold">{cases.length}</p></Card>
        <Card className="p-4 shadow-card"><p className="text-sm text-muted-foreground">Average readiness</p><p className="font-display text-3xl font-bold">{avg}%</p></Card>
        <Card className="p-4 shadow-card"><p className="text-sm text-muted-foreground">Routed to human review</p><p className="font-display text-3xl font-bold">{cases.filter((c) => c.needs_human_review).length}</p></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <CaseStatusChart cases={cases} />
        <ReadinessCategoryChart statuses={rows.map((r) => r.status as DocStatus)} />
      </div>
      <Disclaimer />
    </main>
  );
}
