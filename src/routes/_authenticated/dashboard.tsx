import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Activity, ClipboardCheck, FilePlus2, FileWarning, Search, UserRoundSearch, FolderOpen } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CaseStatusBadge, DemoBadge, Disclaimer, StatusBadge } from "@/components/care/badges";
import { CaseIdCell } from "@/components/care/CaseId";
import { CaseStatusChart, ReadinessCategoryChart } from "@/components/care/charts";
import { activityQuery, allValidationsQuery, casesQuery, checklistsQuery } from "@/lib/queries";
import { CASE_STATUS_LABEL, evaluateChecklist, type DocStatus } from "@/lib/readiness";
import { useAuth } from "@/lib/auth";

type Search = { q?: string | undefined; hospital?: string | undefined; insurer?: string | undefined; tpa?: string | undefined; status?: string | undefined };

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    hospital: typeof s["hospital"] === "string" ? s["hospital"] : undefined,
    insurer: typeof s["insurer"] === "string" ? s["insurer"] : undefined,
    tpa: typeof s["tpa"] === "string" ? s["tpa"] : undefined,
    status: typeof s["status"] === "string" ? s["status"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Dashboard — ClaimRight AI" },
      { name: "description", content: "Your cashless pre-authorisation cases, document readiness and recent activity." },
      { property: "og:title", content: "Dashboard — ClaimRight AI" },
      { property: "og:description", content: "Track case readiness and documents." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(casesQuery),
      context.queryClient.ensureQueryData(allValidationsQuery),
      context.queryClient.ensureQueryData(checklistsQuery),
      context.queryClient.ensureQueryData(activityQuery),
    ]),
  component: Dashboard,
  errorComponent: ({ error }) => <div className="p-8 text-danger">{(error as Error).message}</div>,
});

function Dashboard() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard" });
  const { isAdmin, isReviewer } = useAuth();
  const { data: cases } = useSuspenseQuery(casesQuery);
  const { data: validations } = useSuspenseQuery(allValidationsQuery);
  const { data: checklists } = useSuspenseQuery(checklistsQuery);
  const { data: activity } = useSuspenseQuery(activityQuery);

  const set = (k: keyof Search, v: string | undefined) =>
    navigate({ search: (p) => ({ ...p, [k]: v && v !== "all" ? v : undefined }) });

  const uniq = (k: "hospital" | "insurer" | "tpa") => [...new Set(cases.map((c) => c[k]).filter(Boolean) as string[])];

  const q = search.q?.trim().toLowerCase();
  const filtered = cases.filter(
    (c) =>
      (!q || c.patient_name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)) &&
      (!search.hospital || c.hospital === search.hospital) &&
      (!search.insurer || c.insurer === search.insurer) &&
      (!search.tpa || c.tpa === search.tpa) &&
      (!search.status || c.status === search.status),
  );

  // Per-case readiness from that case's matching checklists.
  const perCase = useMemo(
    () =>
      filtered.map((c) => {
        const items = checklists.filter((l) => [c.hospital, c.insurer, c.tpa].includes(l.entity_name)).flatMap((l) => l.checklist_items);
        const uniqueItems = [...new Map(items.map((i) => [i.doc_type, i])).values()];
        return { c, rows: evaluateChecklist(uniqueItems, validations.filter((v) => v.case_id === c.id) as never) };
      }),
    [filtered, checklists, validations],
  );

  const docsPending = perCase.reduce((n, p) => n + p.rows.filter((r) => r.status !== "present").length, 0);
  const cards = [
    { label: "Total cases", value: filtered.length, icon: FolderOpen },
    { label: "Documents pending", value: docsPending, icon: FileWarning },
    { label: "Ready for review", value: filtered.filter((c) => c.status === "ready_for_review").length, icon: ClipboardCheck },
    { label: "Human reviews pending", value: filtered.filter((c) => c.needs_human_review && c.status !== "review_complete").length, icon: UserRoundSearch },
  ];

  const featured = ["Max Healthcare", "AuroraCare Health Insurance"]
    .map((n) => checklists.find((l) => l.entity_name === n))
    .filter(Boolean) as typeof checklists;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">{isAdmin ? "All cases" : isReviewer ? "Assigned cases" : "My cases"}</h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin ? "Admins see every case." : isReviewer ? "Cases assigned to you, plus the shared demo case." : "Only your own cases, plus the shared demo case."}
          </p>
        </div>
        <Button asChild><Link to="/cases/new"><FilePlus2 className="h-4 w-4" /> New case</Link></Button>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-4 shadow-card">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium sm:text-sm">{c.label}</span>
              <c.icon className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 font-display text-3xl font-bold">{c.value}</div>
          </Card>
        ))}
      </section>

      <Card className="p-4 shadow-card">
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search patient or case ID" className="pl-8" value={search.q ?? ""} onChange={(e) => set("q", e.target.value)} />
          </div>
          <FilterSelect label="Hospital" allLabel="All hospitals" value={search.hospital} options={uniq("hospital")} onChange={(v) => set("hospital", v)} />
          <FilterSelect label="Insurer" allLabel="All insurers" value={search.insurer} options={uniq("insurer")} onChange={(v) => set("insurer", v)} />
          <FilterSelect label="TPA" allLabel="All TPAs" value={search.tpa} options={uniq("tpa")} onChange={(v) => set("tpa", v)} />
          <FilterSelect label="Status" allLabel="All statuses" value={search.status} options={Object.keys(CASE_STATUS_LABEL)} labels={CASE_STATUS_LABEL} onChange={(v) => set("status", v)} />
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Case ID</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Hospital</TableHead>
                <TableHead>Insurer</TableHead>
                <TableHead>TPA</TableHead>
                <TableHead>Admission</TableHead>
                <TableHead>Readiness</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {perCase.length === 0 && (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No cases match these filters.</TableCell></TableRow>
              )}
              {perCase.map(({ c }) => (
                <TableRow key={c.id}>
                  <TableCell className="whitespace-nowrap"><CaseIdCell id={c.id} /></TableCell>
                  <TableCell className="font-medium">
                    <div>{c.patient_name}</div>
                    {c.is_demo && <DemoBadge label="Demo case" />}
                  </TableCell>
                  <TableCell>{c.hospital}</TableCell>
                  <TableCell>{c.insurer}</TableCell>
                  <TableCell>{c.tpa ?? "—"}</TableCell>
                  <TableCell>{c.admission_date ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold">{c.readiness_score}%</span>
                      <CaseStatusBadge status={c.status} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="sm" variant="outline"><Link to="/readiness" search={{ caseId: c.id }}>Check</Link></Button>
                      <Button asChild size="sm" variant="ghost"><Link to="/upload" search={{ caseId: c.id }}>Upload</Link></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        {featured.map((l) => {
          const rel = perCase.filter((p) => [p.c.hospital, p.c.insurer].includes(l.entity_name));
          return (
            <Card key={l.id} className="p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{l.entity_name} checklist</h3>
                <DemoBadge label="Demo checklist" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Source: {l.source} · Dated {l.source_date}</p>
              <ul className="mt-4 divide-y">
                {l.checklist_items.map((i) => {
                  const counts = rel.map((p) => p.rows.find((r) => r.doc_type === i.doc_type)?.status).filter(Boolean) as DocStatus[];
                  const tally = (["present", "needs_attention", "unclear", "missing"] as DocStatus[]).map((s) => [s, counts.filter((x) => x === s).length] as const).filter(([, n]) => n > 0);
                  return (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <span>{i.label}</span>
                      <span className="flex flex-wrap gap-1">
                        {tally.length === 0 && <span className="text-xs text-muted-foreground">No case</span>}
                        {tally.map(([st, n]) => (
                          <span key={st} className="flex items-center gap-1"><StatusBadge status={st} />{rel.length > 1 && <span className="text-xs text-muted-foreground">×{n}</span>}</span>
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[11px] text-muted-foreground">Counts across {rel.length} visible case(s). Simulated results for demo data.</p>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <CaseStatusChart cases={filtered} />
        <ReadinessCategoryChart statuses={perCase.flatMap((p) => p.rows.map((r) => r.status))} />
        <Card className="p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-semibold"><Activity className="h-4 w-4 text-primary" /> Recent activity</h3>
          <ul className="mt-3 space-y-3">
            {activity.length === 0 && <li className="text-sm text-muted-foreground">Nothing yet.</li>}
            {activity.map((a) => (
              <li key={a.id} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">{a.kind}</span>
                  <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-0.5">{a.message}</p>
                {a.cases?.is_demo && <DemoBadge label="Simulated" />}
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <Disclaimer />
    </main>
  );
}

function FilterSelect({ label, allLabel, value, options, labels, onChange }: { label: string; allLabel: string; value?: string | undefined; options: string[]; labels?: Record<string, string> | undefined; onChange: (v: string) => void }) {
  return (
    <Select value={value ?? "all"} onValueChange={onChange}>
      <SelectTrigger><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{labels?.[o] ?? o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
