import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CasePicker } from "@/components/care/CasePicker";
import { DemoBadge, Disclaimer, StatusBadge } from "@/components/care/badges";
import { supabase } from "@/integrations/supabase/client";
import { analyzeDocument } from "@/lib/analyze.functions";
import { caseQuery, casesQuery } from "@/lib/queries";
import { ACCEPTED_MIME, DOC_TYPES, approvedIdListText, docTypeLabel } from "@/lib/readiness";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/upload")({
  validateSearch: (s: Record<string, unknown>): { caseId?: string | undefined } => ({ caseId: typeof s["caseId"] === "string" ? s["caseId"] : undefined }),
  head: () => ({
    meta: [
      { title: "Upload documents — ClaimRight AI" },
      { name: "description", content: "Upload PDF, JPG or PNG documents for an AI readiness check." },
      { property: "og:title", content: "Upload documents — ClaimRight AI" },
      { property: "og:description", content: "Upload documents for an AI readiness check." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(casesQuery),
  component: UploadPage,
});

function UploadPage() {
  const { caseId } = Route.useSearch();
  const navigate = useNavigate({ from: "/upload" });
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold">Document upload</h1>
        <p className="text-sm text-muted-foreground">PDF, JPG or PNG up to 10 MB. Files are private to the case.</p>
      </div>
      <CasePicker value={caseId} onChange={(id) => navigate({ search: { caseId: id } })} />
      {caseId ? (
        <Suspense fallback={<Loader2 className="h-5 w-5 animate-spin" />}>
          <CaseUploads caseId={caseId} />
        </Suspense>
      ) : (
        <p className="text-sm text-muted-foreground">Pick a case to start.</p>
      )}
      <Disclaimer />
    </main>
  );
}

function CaseUploads({ caseId }: { caseId: string }) {
  const { data } = useSuspenseQuery(caseQuery(caseId));
  const { user } = useAuth();
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeDocument);
  const [docType, setDocType] = useState("insurance_card");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [acceptTestingSamples, setAcceptTestingSamples] = useState(import.meta.env.DEV);
  const [lastResult, setLastResult] = useState<Awaited<ReturnType<typeof analyzeDocument>> | null>(null);

  if (!data.case) return <p className="text-sm text-muted-foreground">You don't have access to this case.</p>;
  const isDemo = data.case.is_demo;

  async function runAnalysis(id: string) {
    setBusy(id);
    try {
      const r = await analyze({ data: { documentId: id, acceptTestingSamples } });
      setLastResult(r);
      toast.success(r.sampleAccepted ? "Sample accepted for testing" : "AI check complete");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI check failed");
    } finally {
      setBusy(null);
      qc.invalidateQueries();
    }
  }

  async function upload() {
    if (!file || !user) return;
    if (!ACCEPTED_MIME.includes(file.type)) { toast.error("Only PDF, JPG or PNG files are supported."); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("File is larger than 10 MB."); return; }
    setBusy("upload");
    const path = `${caseId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const up = await supabase.storage.from("case-documents").upload(path, file, { contentType: file.type });
    if (up.error) {
      setBusy(null);
      { toast.error(up.error.message); return; }
    }
    const { data: doc, error } = await supabase
      .from("documents")
      .insert({ case_id: caseId, doc_type: docType, file_name: file.name, storage_path: path, mime_type: file.type, size_bytes: file.size, uploaded_by: user.id })
      .select()
      .single();
    if (error) {
      setBusy(null);
      { toast.error(error.message); return; }
    }
    await supabase.from("activity_log").insert({ case_id: caseId, actor_id: user.id, kind: "upload", message: `Uploaded ${docTypeLabel(docType)}: ${file.name}` });
    setFile(null);
    await runAnalysis(doc.id);
  }

  async function view(path: string) {
    const { data: s, error } = await supabase.storage.from("case-documents").createSignedUrl(path, 60);
    if (error) { toast.error(error.message); return; }
    window.open(s.signedUrl, "_blank", "noopener");
  }

  return (
    <>
      {isDemo ? (
        <Card className="border-dashed p-4 text-sm">
          <DemoBadge /> <span className="ml-2">The demo case is read-only. Create your own case to upload real files.</span>
        </Card>
      ) : (
        <Card className="p-5 shadow-card">
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label>Document type</Label>
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="file">File</Label>
              <input id="file" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary" />
            </div>
            <Button onClick={upload} disabled={!file || !!busy}>
              {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} Upload & check
            </Button>
          </div>
          {docType === "id_proof" && (
            <p className="mt-3 text-xs text-muted-foreground">Accepted photo IDs: {approvedIdListText()}.</p>
          )}
          {import.meta.env.DEV && (
            <div className="mt-4 flex items-center gap-3 border-t pt-4">
              <Switch id="testing-samples" checked={acceptTestingSamples} onCheckedChange={setAcceptTestingSamples} disabled={!!busy} />
              <Label htmlFor="testing-samples">Testing phase: accept marked sample documents</Label>
            </div>
          )}
        </Card>
      )}

      {lastResult && (
        <Card className="p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><h3 className="font-semibold">{lastResult.sampleAccepted ? "Sample result" : "AI result"}</h3><StatusBadge status={lastResult.status} /></div>
          <p className="mt-2 text-sm">{lastResult.summary}</p>
          {lastResult.issues.map((i, n) => <p key={n} className="mt-2 text-sm"><b>{i.issue}:</b> {i.explanation}</p>)}
          {lastResult.status === "unclear" && <p className="mt-2 text-sm text-unclear">This has been routed to a human reviewer.</p>}
          <Button asChild variant="link" className="px-0"><Link to="/readiness" search={{ caseId }}>See full readiness check →</Link></Button>
        </Card>
      )}

      <Card className="p-5 shadow-card">
        <h3 className="font-semibold">Documents on this case</h3>
        <ul className="mt-3 divide-y">
          {data.documents.length === 0 && <li className="py-3 text-sm text-muted-foreground">No documents yet.</li>}
          {data.documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <div className="text-sm font-medium">{docTypeLabel(d.doc_type)}</div>
                <div className="truncate text-xs text-muted-foreground">{d.file_name}{!d.storage_path && " (demo — no file stored)"}</div>
                {d.ai_summary && <div className="mt-1 text-xs">{d.ai_summary}</div>}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={d.status} />
                {d.storage_path && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => { if (d.storage_path) void view(d.storage_path); }}>View</Button>
                    {!isDemo && (
                      <Button size="sm" variant="outline" disabled={!!busy} onClick={() => runAnalysis(d.id)}>
                        {busy === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Re-check"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
