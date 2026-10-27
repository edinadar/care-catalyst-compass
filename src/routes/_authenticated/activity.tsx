import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoBadge, Disclaimer } from "@/components/care/badges";
import { activityQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/activity")({
  head: () => ({
    meta: [
      { title: "Activity log — ClaimRight AI" },
      { name: "description", content: "Document uploads, validation results and reviewer updates for your visible cases." },
      { property: "og:title", content: "Activity log — ClaimRight AI" },
      { property: "og:description", content: "Recent activity across your visible ClaimRight AI cases." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(activityQuery),
  component: ActivityLog,
});

function ActivityLog() {
  const { data: activity } = useSuspenseQuery(activityQuery);

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Activity className="h-6 w-6 text-primary" /> Activity log</h1>
        <Button asChild variant="outline"><Link to="/dashboard"><ArrowLeft className="h-4 w-4" /> Dashboard</Link></Button>
      </div>
      {activity.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">No activity yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {activity.map((entry) => (
            <li key={entry.id} className="space-y-2 py-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">{entry.kind}</span>
                <time dateTime={entry.created_at} className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</time>
                {entry.cases?.is_demo && <DemoBadge label="Simulated" />}
              </div>
              {entry.cases?.patient_name && <p className="font-medium">{entry.cases.patient_name}</p>}
              <p className="break-words">{entry.message}</p>
            </li>
          ))}
        </ul>
      )}
      <Disclaimer />
    </main>
  );
}