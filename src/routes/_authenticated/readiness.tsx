import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, UserRoundSearch } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { CasePicker } from "@/components/care/CasePicker";
import { CaseIdCell } from "@/components/care/CaseId";
import { CaseUploads } from "@/components/care/CaseUploads";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CaseStatusBadge, DemoBadge, Disclaimer, StatusBadge } from "@/components/care/badges";
import { ResultPoints } from "@/components/care/ResultPoints";
import { supabase } from "@/integrations/supabase/client";
import { caseQuery, casesQuery, checklistsQuery, coverageQuery, creatorsQuery } from "@/lib/queries";
import { isSupportedCoverage, UNSUPPORTED_COVERAGE } from "@/lib/coverage";
import { approvedIdListText, docTypeLabel, evaluateChecklist, needsHumanReview, nextCaseStatus, readinessScore, type DocStatus } from "@/lib/readiness";
import { displayName, useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/readiness")({
  validateSearch: (s: Record<string, unknown>): { caseId?: string | undefined } => ({ caseId: typeof s["caseId"] === "string" ? s["caseId"] : undefined }),
  head: () => ({
    meta: [
      { title: "Readiness checker — ClaimRight AI" },
      { name: "description", content: "See which pre-authorisation documents are present, missing, need attention or are unclear." },
      { property: "og:title", content: "Readiness checker — ClaimRight AI" },
      { property: "og:description", content: "Check document readiness for cashless pre-authorisation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(casesQuery), context.queryClient.ensureQueryData(checklistsQuery), context.queryClient.ensureQueryData(creatorsQuery)]),
  component: ReadinessPage,
});

function ReadinessPage() {
  const { caseId } = Route.useSearch();
  const navigate = useNavigate({ from: "/readiness" });
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold">Readiness checker</h1>
        <p className="text-sm text-muted-foreground">Compares your documents against your insurer's checklist.</p>
      </div>
      <CasePicker value={caseId} onChange={(id) => navigate({ search: { caseId: id } })} />
      {caseId ? (
        <Suspense fallback={<Loader2 className="h-5 w-5 animate-spin" />}><Readiness caseId={caseId} /></Suspense>
      ) : (
        <p className="text-sm text-muted-foreground">Pick a case to check.</p>
      )}
      <Disclaimer />
    </main>
  );
}

function Readiness({ caseId }: { caseId: string }) {
  const { data } = useSuspenseQuery(caseQuery(caseId));
  const { data: lists } = useSuspenseQuery(checklistsQuery);
  const { data: coverage } = useSuspenseQuery(coverageQuery);
  const { data: creators } = useSuspenseQuery(creatorsQuery);
  const { user } = useAuth();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [uploadType, setUploadType] = useState<string | null>(null);
  const c = data.case;
  if (!c) return <p className="text-sm text-muted-foreground">You don't have access to this case.</p>;

  const relevant = lists.filter((l) => l.scope_type === "insurer" && l.entity_name === c.insurer);
  const items = [...new Map(relevant.flatMap((l) => l.checklist_items).map((i) => [i.doc_type, i])).values()];
  const rows = evaluateChecklist(items, data.validations as never);
  const score = readinessScore(rows);
  const human = needsHumanReview(rows) || c.needs_human_review;
  const supported = isSupportedCoverage(coverage, c);
  const latestByType = (t: string) => data.validations.filter((v) => v.doc_type === t);

  async function save() {
    if (!c || !supported) { toast.error(UNSUPPORTED_COVERAGE); return; }
    const status = c.status === "under_review" || c.status === "review_complete" ? c.status : nextCaseStatus(rows);
    const { error } = await supabase.from("cases").update({ readiness_score: score, status, needs_human_review: human }).eq("id", caseId);
    if (error) { toast.error(error.message); return; }
    if (user) await supabase.from("activity_log").insert({ case_id: caseId, actor_id: user.id, kind: "validation", message: `Readiness updated to ${score}%` });
    qc.invalidateQueries();
    toast.success("Readiness saved");
  }
  async function requestReview() {
    if (!supported) { toast.error(UNSUPPORTED_COVERAGE); return; }
    const { error } = await supabase.from("cases").update({ needs_human_review: true }).eq("id", caseId);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries();
    toast.success("Sent for human review");
  }
  async function toggle(id: string, done: boolean) {
    const { error } = await supabase.from("action_items").update({ done }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["case", caseId] });
  }
  async function addNote() {
    const text = note.trim();
    if (!text || !user) return;
    setSavingNote(true);
    const { error } = await supabase.from("reviewer_notes").insert({ case_id: caseId, reviewer_id: user.id, reviewer_name: displayName(user), note: text });
    setSavingNote(false);
    if (error) { toast.error(error.message); return; }
    setNote("");
    qc.invalidateQueries({ queryKey: ["case", caseId] });
    qc.invalidateQueries({ queryKey: ["notes"] });
    toast.success("Note saved — it now appears on the Dashboard.");
  }

  return (
    <>
      <Card className="p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{c.patient_name}</h2>
              <CaseIdCell code={c.case_code} />
              {c.is_demo && <DemoBadge label="Demo case — simulated results" />}
            </div>
            <p className="text-sm text-muted-foreground">{c.hospital} · {c.insurer}{c.tpa ? ` · ${c.tpa}` : ""} · Admission {c.admission_date ?? "TBC"}</p>
            <p className="text-xs text-muted-foreground">Created by {c.patient_user_id ? creators.get(c.patient_user_id) || "unknown user" : "—"}</p>
            <div className="mt-2 flex gap-2"><CaseStatusBadge status={c.status} />{human && <span className="inline-flex items-center gap-1 rounded-full bg-unclear-soft px-2.5 py-0.5 text-xs font-semibold text-unclear"><UserRoundSearch className="h-3 w-3" /> Human review</span>}</div>
          </div>
          <div className="w-full sm:w-56">
            <div className="flex justify-between text-sm"><span>Readiness</span><b>{score}%</b></div>
            <Progress value={score} className="mt-1" />
            <p className="mt-1 text-[11px] text-muted-foreground">Document readiness only — not a claim decision.</p>
          </div>
        </div>
        {!c.is_demo && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={save} disabled={!supported}>Save readiness</Button>
            <Button variant="outline" onClick={requestReview} disabled={!supported}>Ask a person to review</Button>
            <Button variant="ghost" onClick={() => setUploadType("insurance_card")}><FileUp className="h-4 w-4" />Upload documents</Button>
          </div>
        )}
        {!supported && <p role="alert" className="mt-3 text-sm text-danger">{UNSUPPORTED_COVERAGE} Existing case details are retained. <Link to="/portal" className="underline">Update your selection in Claims Hub.</Link></p>}
      </Card>

      <Card className="p-5 shadow-card">
        <h3 className="font-semibold">Document checklist</h3>
        <ul className="mt-3 divide-y">
          {rows.map((r) => {
            const v = latestByType(r.doc_type)[0];
            return (
              <li key={r.doc_type} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 text-sm font-medium">{r.label}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    {r.optional && r.status === "missing" ? (
                      <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Optional</span>
                    ) : (
                      <StatusBadge status={r.status as DocStatus} />
                    )}
                    <Button size="sm" variant="outline" onClick={() => setUploadType(r.doc_type)} aria-label={`Upload ${r.label}`}><FileUp className="h-4 w-4" />Upload</Button>
                  </div>
                </div>
                {v?.issue && <p className="mt-1 text-sm font-semibold text-foreground">{v.issue}</p>}
                <ResultPoints text={v?.explanation} className="mt-1 text-sm text-muted-foreground" />
                {v && <p className="mt-1 text-[11px] text-muted-foreground">Checked by {v.source === "ai" ? "AI" : v.source === "demo" ? "demo simulation" : v.source}{v.confidence != null ? ` · confidence ${Math.round(Number(v.confidence) * 100)}%` : ""}</p>}
                {!v && <p className="mt-1 text-sm text-muted-foreground">{r.optional ? `Optional — upload your ${docTypeLabel(r.doc_type).toLowerCase()} if you have it.` : `Upload your ${docTypeLabel(r.doc_type).toLowerCase()} to check it.`}</p>}
                {r.doc_type === "id_proof" && <p className="mt-1 text-[11px] text-muted-foreground">Accepted photo IDs: {approvedIdListText()}.</p>}
              </li>
            );
          })}
        </ul>
        <div className="mt-4 space-y-1 border-t pt-3">
          {relevant.map((l) => <p key={l.id} className="text-[11px] text-muted-foreground"><b>{l.name}</b> — {l.source} · dated {l.source_date}</p>)}
          {relevant.length === 0 && <p className="text-xs text-muted-foreground">No checklist matches this insurer yet. An admin can add one.</p>}
        </div>
      </Card>

      <Card className="p-5 shadow-card">
        <h3 className="font-semibold">Your action checklist</h3>
        <ul className="mt-3 space-y-3">
          {data.actions.length === 0 && <li className="text-sm text-muted-foreground">No outstanding actions.</li>}
          {data.actions.map((a) => (
            <li key={a.id} className="flex items-start gap-3">
              <Checkbox checked={a.done} disabled={c.is_demo} onCheckedChange={(v) => toggle(a.id, !!v)} className="mt-0.5" />
              <div>
                <p className={a.done ? "text-sm line-through text-muted-foreground" : "text-sm font-medium"}>{a.title} <span className="ml-1 text-[10px] uppercase text-muted-foreground">{a.priority}</span></p>
                {a.detail && <p className="text-xs text-muted-foreground">{a.detail}</p>}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5 shadow-card">
        <h3 className="font-semibold">Notes &amp; updates</h3>
        <p className="mt-1 text-xs text-muted-foreground">Write updates and observations about this case. The latest note is shown on the Dashboard cases table.</p>
        {!c.is_demo && (
          <div className="mt-3 space-y-2">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="e.g. Called the hospital — revised cost estimate expected tomorrow."
              aria-label="Add a note"
            />
            <Button onClick={addNote} disabled={savingNote || !note.trim()}>{savingNote ? "Saving…" : "Save note"}</Button>
          </div>
        )}
        <ul className="mt-4 space-y-2">
          {data.notes.length === 0 && <li className="text-sm text-muted-foreground">No notes yet.</li>}
          {data.notes.map((n) => (
            <li key={n.id} className="border-t pt-2 text-sm">
              <b>{n.reviewer_name ?? "Team"}:</b> {n.note}
              <span className="ml-2 text-[11px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Dialog open={uploadType !== null} onOpenChange={(o) => { if (!o) setUploadType(null); }}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Upload documents</DialogTitle>
            <DialogDescription>PDF, JPG or PNG up to 10 MB. Files are private to the case.</DialogDescription>
          </DialogHeader>
          {uploadType && (
            <div className="space-y-4">
              <Suspense fallback={<Loader2 className="h-5 w-5 animate-spin" />}>
                <CaseUploads key={`${caseId}:${uploadType}`} caseId={caseId} initialDocType={uploadType} />
              </Suspense>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
