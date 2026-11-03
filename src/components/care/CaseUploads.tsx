import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp, Loader2, Sparkles, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DemoBadge, StatusBadge } from "@/components/care/badges";
import { ResultPoints } from "@/components/care/ResultPoints";
import { supabase } from "@/integrations/supabase/client";
import { analyzeDocument } from "@/lib/analyze.functions";
import { caseQuery } from "@/lib/queries";
import { ACCEPTED_MIME, DOC_TYPES, approvedIdListText, docTypeLabel, isOptionalDocType } from "@/lib/readiness";
import { useAuth } from "@/lib/auth";
import { deleteUploadedDocuments } from "@/lib/document-deletion";
import { replaceUploadedDocument, type ReplacementTarget } from "@/lib/document-replacement";
import { canUploadDocument, MAX_FILES_PER_DOCUMENT_TYPE, uploadedFileCount } from "@/lib/document-upload-limit";

export function CaseUploads({ caseId, initialDocType }: { caseId: string; initialDocType?: string | undefined }) {
  const { data } = useSuspenseQuery(caseQuery(caseId));
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeDocument);
  const [docType, setDocType] = useState(initialDocType ?? "insurance_card");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<Awaited<ReturnType<typeof analyzeDocument>> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const reuploadInput = useRef<HTMLInputElement>(null);
  const reuploadTarget = useRef<ReplacementTarget | null>(null);

  if (!data.case) return <p className="text-sm text-muted-foreground">You don't have access to this case.</p>;
  const isDemo = data.case.is_demo;
  const canManage = !isDemo && (isAdmin || data.case.patient_user_id === user?.id || data.case.assigned_reviewer_id === user?.id);
  const uploads = canManage ? data.documents.filter((d) => d.storage_path) : [];
  const selectedDocuments = uploads.filter((d) => selected.has(d.id));
  const allSelected = uploads.length > 0 && selectedDocuments.length === uploads.length;
  const typeFileCount = uploadedFileCount(data.documents, docType);
  const uploadLimitReached = !canUploadDocument(data.documents, docType);

  async function deleteSelected() {
    if (!canManage || !selectedDocuments.length || busy) return;
    setBusy("delete");
    try {
      await deleteUploadedDocuments(selectedDocuments, {
        removeFiles: async (paths) => {
          const { error } = await supabase.storage.from("case-documents").remove(paths);
          if (error) throw error;
        },
        removeChecks: async (ids) => {
          const { error } = await supabase.from("validation_results").delete().eq("case_id", caseId).in("document_id", ids);
          if (error) throw error;
        },
        removeRecords: async (ids) => {
          const { data: removed, error } = await supabase.from("documents").delete().eq("case_id", caseId).in("id", ids).select("id");
          if (error) throw error;
          if (removed.length !== ids.length) throw new Error("Some documents could not be deleted. Please refresh and try again.");
        },
      });
      if (user) await supabase.from("activity_log").insert({ case_id: caseId, actor_id: user.id, kind: "upload", message: `Deleted documents: ${selectedDocuments.map((d) => d.file_name).join(", ")}` });
      setSelected(new Set());
      setLastResult(null);
      setConfirmOpen(false);
      toast.success(`${selectedDocuments.length} document${selectedDocuments.length === 1 ? "" : "s"} deleted`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the selected documents. Please try again.");
    } finally {
      setBusy(null);
      await qc.invalidateQueries();
    }
  }

  async function runAnalysis(id: string) {
    setBusy(id);
    try {
      const r = await analyze({ data: { documentId: id } });
      setLastResult(r);
      toast.success("AI check complete");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI check failed");
    } finally {
      setBusy(null);
      qc.invalidateQueries();
    }
  }

  async function upload(uploadFile = file, uploadType = docType, replacement?: ReplacementTarget) {
    if (!uploadFile || !user || busy) return;
    if (replacement && !canManage) return;
    if (!canUploadDocument(data.documents, uploadType, Boolean(replacement))) {
      toast.error("Maximum 5 files per document type. Re-upload an existing file or delete one before adding another.");
      return;
    }
    if (!ACCEPTED_MIME.includes(uploadFile.type)) { toast.error("Only PDF, JPG or PNG files are supported."); return; }
    if (uploadFile.size > 10 * 1024 * 1024) { toast.error("File is larger than 10 MB."); return; }
    setBusy("upload");
    setLastResult(null);
    const path = `${caseId}/${crypto.randomUUID()}-${uploadFile.name.replace(/[^\w.-]/g, "_")}`;
    const fields = { doc_type: uploadType, file_name: uploadFile.name, storage_path: path, mime_type: uploadFile.type, size_bytes: uploadFile.size, uploaded_by: user.id };
    const uploadFileToStorage = async () => {
      const { error } = await supabase.storage.from("case-documents").upload(path, uploadFile, { contentType: uploadFile.type });
      if (error) throw error;
    };
    const removeFile = async (filePath: string) => {
      const { error } = await supabase.storage.from("case-documents").remove([filePath]);
      if (error) throw error;
    };
    try {
      let documentId: string;
      if (replacement) {
        const result = await replaceUploadedDocument(replacement, {
          uploadFile: uploadFileToStorage,
          updateDocument: async (id) => {
            const { error } = await supabase.from("documents")
              .update({ ...fields, status: "unclear", ai_summary: null, created_at: new Date().toISOString() })
              .eq("case_id", caseId).eq("id", id).eq("storage_path", replacement.storage_path ?? "")
              .select("id").single();
            if (error) throw error;
          },
          removeNewFile: () => removeFile(path),
          removeChecks: async (id) => {
            const { error } = await supabase.from("validation_results").delete().eq("case_id", caseId).eq("document_id", id);
            if (error) throw new Error("Document replaced, but previous check results could not be cleared. Please try Re-check.");
          },
          removeOldFile: removeFile,
        });
        documentId = result.documentId;
        if (!result.oldFileRemoved) toast.warning("Document replaced, but the old stored file could not be removed.");
        toast.success("Document replaced");
      } else {
        await uploadFileToStorage();
        const { data: doc, error } = await supabase.from("documents").insert({ case_id: caseId, ...fields }).select("id").single();
        if (error) {
          await removeFile(path).catch(() => undefined);
          throw error;
        }
        documentId = doc.id;
      }
      await supabase.from("activity_log").insert({ case_id: caseId, actor_id: user.id, kind: "upload", message: `${replacement ? "Replaced" : "Uploaded"} ${docTypeLabel(uploadType)}: ${uploadFile.name}` });
      if (!replacement) setFile(null);
      await runAnalysis(documentId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the document. Please try again.");
    } finally {
      setBusy(null);
      await qc.invalidateQueries();
    }
  }

  async function view(path: string) {
    const { data: s, error } = await supabase.storage.from("case-documents").createSignedUrl(path, 60);
    if (error) { toast.error(error.message); return; }
    window.open(s.signedUrl, "_blank", "noopener");
  }

  return (
    <>
      <input ref={reuploadInput} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" aria-label="Re-upload document file" onChange={(event) => {
        const replacement = event.target.files?.[0];
        const target = reuploadTarget.current;
        reuploadTarget.current = null;
        event.target.value = "";
        if (replacement && target) void upload(replacement, target.doc_type, target);
      }} />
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
                <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}{isOptionalDocType(d.value) && " (optional)"}</SelectItem>)}{initialDocType && !DOC_TYPES.some((d) => d.value === initialDocType) && <SelectItem value={initialDocType}>{docTypeLabel(initialDocType)}</SelectItem>}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{typeFileCount} / {MAX_FILES_PER_DOCUMENT_TYPE} files saved</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="file">File</Label>
              <input id="file" type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={uploadLimitReached || !!busy} onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary" />
            </div>
            <Button onClick={() => void upload()} disabled={!file || !!busy || uploadLimitReached}>
              {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} Upload & check
            </Button>
          </div>
          {uploadLimitReached && <p className="mt-3 text-sm text-warning">Maximum 5 files saved for this document type. Re-upload an existing file or delete one to add another.</p>}
          {docType === "id_proof" && (
            <p className="mt-3 text-xs text-muted-foreground">Accepted photo IDs: {approvedIdListText()}.</p>
          )}
        </Card>
      )}

      {lastResult && (
        <Card className="p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><h3 className="font-semibold">AI result</h3><StatusBadge status={lastResult.status} /></div>
          <ResultPoints text={lastResult.summary} className="mt-2 text-sm" />
          {lastResult.issues.map((i, n) => (
            <div key={n} className="mt-2">
              <p className="text-sm font-semibold">{i.issue}</p>
              <ResultPoints text={i.explanation} className="text-sm" />
            </div>
          ))}
          {lastResult.status === "unclear" && <p className="mt-2 text-sm text-unclear">This has been routed to a human reviewer.</p>}
        </Card>
      )}

      <Card className="p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">Saved Documents</h3>
          {selectedDocuments.length > 0 && <Button variant="destructive" size="sm" disabled={!!busy} onClick={() => setConfirmOpen(true)}><Trash2 className="h-4 w-4" />Delete selected ({selectedDocuments.length})</Button>}
        </div>
        {uploads.length > 0 && (
          <label className="mt-4 flex items-center gap-2 text-sm">
            <Checkbox aria-label="Select to delete all" disabled={!!busy} checked={allSelected ? true : selectedDocuments.length > 0 ? "indeterminate" : false} onCheckedChange={(checked) => setSelected(checked === true ? new Set(uploads.map((d) => d.id)) : new Set())} />
            Select to delete all
          </label>
        )}
        <ul className="mt-3 divide-y">
          {data.documents.length === 0 && <li className="py-3 text-sm text-muted-foreground">No documents yet.</li>}
          {data.documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="flex w-full min-w-0 items-start gap-3 sm:w-auto sm:flex-1">
                {canManage && d.storage_path && <Checkbox className="mt-0.5" aria-label={`Select ${d.file_name ?? docTypeLabel(d.doc_type)}`} disabled={!!busy} checked={selected.has(d.id)} onCheckedChange={(checked) => setSelected((previous) => { const next = new Set(previous); if (checked === true) next.add(d.id); else next.delete(d.id); return next; })} />}
                <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{docTypeLabel(d.doc_type)}</span><StatusBadge status={d.status} /></div>
                <div className="truncate text-xs text-muted-foreground">{d.file_name}{!d.storage_path && " (demo — no file stored)"}</div>
                <div className="text-[11px] text-muted-foreground">Uploaded {new Date(d.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</div>
                <ResultPoints text={d.ai_summary} className="mt-1 text-xs" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {d.storage_path && (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => { if (d.storage_path) void view(d.storage_path); }}>View</Button>
                    {!isDemo && (
                      <>
                      {canManage && <Button size="sm" variant="outline" disabled={!!busy} aria-label={`Re-upload ${d.file_name ?? docTypeLabel(d.doc_type)}`} onClick={() => {
                        reuploadTarget.current = { id: d.id, doc_type: d.doc_type, storage_path: d.storage_path };
                        reuploadInput.current?.click();
                      }}><FileUp className="h-4 w-4" />Re-upload</Button>}
                      <Button size="sm" variant="outline" disabled={!!busy} onClick={() => runAnalysis(d.id)}>
                        {busy === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Re-check"}
                      </Button>
                      </>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <AlertDialog open={confirmOpen} onOpenChange={(open) => { if (busy !== "delete") setConfirmOpen(open); }}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedDocuments.length} document{selectedDocuments.length === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete the selected documents? Their files and document check results will be permanently removed. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-48 overflow-y-auto text-sm">{selectedDocuments.map((d) => <li key={d.id} className="break-words py-1">{d.file_name ?? docTypeLabel(d.doc_type)}</li>)}</ul>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={!!busy || !selectedDocuments.length} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={(event) => { event.preventDefault(); void deleteSelected(); }}>{busy === "delete" ? "Deleting…" : "Yes, delete"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
