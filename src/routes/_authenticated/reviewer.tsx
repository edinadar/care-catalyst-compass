import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CaseStatusBadge, DemoBadge, Disclaimer, StatusBadge } from "@/components/care/badges";
import { ResultPoints } from "@/components/care/ResultPoints";
import { supabase } from "@/integrations/supabase/client";
import { caseQuery, casesQuery, coverageQuery, creatorsQuery } from "@/lib/queries";
import { isSupportedCoverage, UNSUPPORTED_COVERAGE } from "@/lib/coverage";
import { docTypeLabel } from "@/lib/readiness";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/reviewer")({
  head: () => ({
    meta: [
      { title: "Claims reviewer — ClaimRight AI" },
      { name: "description", content: "Review assigned pre-authorisation cases and update review status." },
      { property: "og:title", content: "Claims reviewer — ClaimRight AI" },
      { property: "og:description", content: "Review assigned cases." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(casesQuery),
      context.queryClient.ensureQueryData(creatorsQuery),
    ]),
  component: ReviewerPage,
});

function ReviewerPage() {
  const { isReviewer, isAdmin, user } = useAuth();
  const { data: cases } = useSuspenseQuery(casesQuery);
  const { data: creators } = useSuspenseQuery(creatorsQuery);
  const [sel, setSel] = useState<string | null>(null);
  if (!isReviewer && !isAdmin) return <main className="p-8 text-sm text-muted-foreground">This page is for claims reviewers.</main>;

  const mine = cases.filter((c) => isAdmin || c.assigned_reviewer_id === user?.id || c.is_demo);
  const queue = [...mine].sort((a, b) => Number(b.needs_human_review) - Number(a.needs_human_review));

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[360px_1fr]">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">Review queue</h1>
        {queue.length === 0 && <p className="text-sm text-muted-foreground">No cases assigned to you.</p>}
        {queue.map((c) => (
          <button key={c.id} onClick={() => setSel(c.id)} className={`w-full rounded-xl border bg-card p-3 text-left shadow-card ${sel === c.id ? "ring-2 ring-primary" : ""}`}>
            <div className="flex items-center justify-between gap-2"><span className="font-medium">{c.patient_name}</span><CaseStatusBadge status={c.status} /></div>
            <p className="text-xs text-muted-foreground">{c.hospital} · {c.insurer}</p>
            <p className="text-xs text-muted-foreground">Created by {c.patient_user_id ? creators.get(c.patient_user_id) || "unknown user" : "—"}</p>
            <div className="mt-1 flex gap-2">
              {c.needs_human_review && <span className="text-xs font-semibold text-unclear">Needs human review</span>}
              {c.is_demo && <DemoBadge label="Demo" />}
            </div>
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {sel ? <Suspense fallback={<Loader2 className="h-5 w-5 animate-spin" />}><ReviewPanel caseId={sel} creator={creators.get(cases.find((c) => c.id === sel)?.patient_user_id ?? "")} /></Suspense> : <p className="pt-12 text-sm text-muted-foreground">Select a case to review.</p>}
        <Disclaimer />
      </div>
    </main>
  );
}

function ReviewPanel({ caseId, creator }: { caseId: string; creator?: string | undefined }) {
  const { data } = useSuspenseQuery(caseQuery(caseId));
  const { data: coverage } = useSuspenseQuery(coverageQuery);
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string>("under_review");
  const c = data.case;
  if (!c) return <p>This case is unavailable.</p>;
  const supported = isSupportedCoverage(coverage, c);
  const canAct = isAdmin || c.assigned_reviewer_id === user?.id;

  async function submit() {
    if (!user || !c) return;
    if (!supported) { toast.error(UNSUPPORTED_COVERAGE); return; }
    const up = await supabase.from("cases").update({ status: status as never, needs_human_review: status === "review_complete" ? false : c.needs_human_review }).eq("id", caseId);
    if (up.error) { toast.error(up.error.message); return; }
    if (note.trim()) {
      const n = await supabase.from("reviewer_notes").insert({ case_id: caseId, reviewer_id: user.id, reviewer_name: user.email ?? null, note, status_set: status as never });
      if (n.error) { toast.error(n.error.message); return; }
    }
    await supabase.from("activity_log").insert({ case_id: caseId, actor_id: user.id, kind: "review", message: `Reviewer set status: ${status.replace(/_/g, " ")}` });
    setNote("");
    qc.invalidateQueries();
    toast.success("Review saved");
  }

  return (
    <>
      <Card className="p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">{c.patient_name}</h2>{c.is_demo && <DemoBadge />}</div>
        <p className="text-sm text-muted-foreground">{c.hospital} · {c.insurer} · {c.tpa ?? "No TPA"} · Policy {c.policy_number ?? "—"} · ₹{c.estimated_cost ?? "—"}</p>
        {creator && <p className="text-sm text-muted-foreground">Created by {creator}</p>}
        <Button asChild variant="link" className="px-0"><Link to="/readiness" search={{ caseId }}>Open readiness checker →</Link></Button>
      </Card>
      <Card className="p-5 shadow-card">
        <h3 className="font-semibold">Validation findings</h3>
        <ul className="mt-2 divide-y">
          {data.validations.map((v) => (
            <li key={v.id} className="py-2 text-sm">
              <div className="flex items-center justify-between gap-2"><b>{docTypeLabel(v.doc_type)}</b><StatusBadge status={v.status} /></div>
              {v.issue && <p className="mt-1 font-semibold text-foreground">{v.issue}</p>}
              <ResultPoints text={v.explanation} className="text-muted-foreground" />
            </li>
          ))}
        </ul>
      </Card>
      <Card className="p-5 shadow-card">
        <h3 className="font-semibold">Update review</h3>
        {canAct ? (
          <div className="mt-3 space-y-3">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="sm:w-64"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="under_review">Under review</SelectItem>
                <SelectItem value="needs_info">More info needed</SelectItem>
                <SelectItem value="review_complete">Review complete</SelectItem>
              </SelectContent>
            </Select>
            <Textarea placeholder="Note for the patient (plain language)" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button onClick={submit} disabled={!supported}>Save review</Button>
            {!supported && <p role="alert" className="text-sm text-danger">{UNSUPPORTED_COVERAGE}</p>}
            <p className="text-[11px] text-muted-foreground">"Review complete" means documents were checked — it is not an insurer approval.</p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Only the assigned reviewer or an admin can update this case.</p>
        )}
        {data.notes.map((n) => <p key={n.id} className="mt-3 border-t pt-2 text-sm"><b>{n.reviewer_name ?? "Reviewer"}:</b> {n.note}</p>)}
      </Card>
    </>
  );
}
