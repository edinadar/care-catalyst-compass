import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { documentCheckStatus, type DocumentAnalysis } from "./document-analysis";
import { z } from "zod";
import { approvedIdListText } from "./readiness";

export const analyzeDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { documentId: string }) => z.object({ documentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: doc, error } = await supabase.from("documents").select("*").eq("id", data.documentId).single();
    if (error || !doc) throw new Error("Document not found");
    if (!doc.storage_path || !doc.mime_type) throw new Error("No file to analyse");

    const { data: c } = await supabase.from("cases").select("*").eq("id", doc.case_id).single();
    if (!c) throw new Error("Case not found");

    const { data: lists } = await supabase
      .from("checklists")
      .select("entity_name, checklist_items(doc_type,label,guidance)")
      .eq("scope_type", "insurer").eq("entity_name", c.insurer);
    const guidance = (lists ?? [])
      .flatMap((l) => (l.checklist_items ?? []).filter((i) => i.doc_type === doc.doc_type).map((i) => `${l.entity_name}: ${i.label} — ${i.guidance ?? ""}`))
      .join("; ");
    const approvedIdRule =
      doc.doc_type === "id_proof"
        ? `Approved photo IDs: ${approvedIdListText()}. If the ID shown is not one of these and the checklist guidance above does not name another accepted ID, set status needs_attention and explain in plain words that this ID is not on the accepted list. An approved ID that is expired, unreadable, or whose name differs from the policy is also needs_attention.`
        : "";

    const toBase64 = async (blob: Blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    };

    const { data: file, error: dlErr } = await supabase.storage.from("case-documents").download(doc.storage_path);
    if (dlErr || !file) throw new Error("Could not read the file");
    const base64 = await toBase64(file);

    // Photo ID and Insurance card are cross-checked for a matching date of birth.
    const COUNTERPART_TYPE: Record<string, string> = { id_proof: "insurance_card", insurance_card: "id_proof" };
    let counterpart: { base64: string; mime: string; fileName: string; docType: string } | undefined;
    const counterpartType = COUNTERPART_TYPE[doc.doc_type];
    if (counterpartType) {
      const { data: others } = await supabase
        .from("documents")
        .select("id, storage_path, mime_type, file_name, created_at")
        .eq("case_id", c.id)
        .eq("doc_type", counterpartType)
        .not("storage_path", "is", null)
        .order("created_at", { ascending: false })
        .limit(1);
      const other = others?.[0];
      if (other?.storage_path && other.mime_type) {
        const { data: otherFile } = await supabase.storage.from("case-documents").download(other.storage_path);
        if (otherFile) {
          counterpart = {
            base64: await toBase64(otherFile),
            mime: other.mime_type,
            fileName: other.file_name ?? "document",
            docType: counterpartType === "id_proof" ? "Photo ID" : "Insurance card",
          };
        }
      }
    }

    const { analyzeDocumentWithAI } = await import("./ai-gateway.server");
    let analysis: DocumentAnalysis;
    try {
        analysis = await analyzeDocumentWithAI({
          base64,
          mime: doc.mime_type,
          fileName: doc.file_name ?? "document",
          expectedDocType: doc.doc_type,
          caseContext: `Patient ${c.patient_name}; hospital ${c.hospital}; insurer ${c.insurer}; TPA ${c.tpa ?? "none"}; policy ${c.policy_number ?? "unknown"}; admission ${c.admission_date ?? "unknown"}; procedure ${c.procedure_name ?? "unknown"}; estimate ₹${c.estimated_cost ?? "unknown"}`,
          checklistGuidance: [guidance, approvedIdRule].filter(Boolean).join("; ") || "No specific guidance",
          ...(counterpart ? { counterpart } : {}),
        });
    } catch (e: unknown) {
      const status = (e as { statusCode?: number })?.statusCode;
      if (status === 402) throw new Error("AI credits have run out. Add credits in Settings → Plans & credits.");
      if (status === 429) throw new Error("The AI is busy right now. Please try again in a minute.");
      throw new Error("AI analysis failed. Please try again later.");
    }

    // Low-confidence results are treated as Unclear and routed to a person.
    const status = documentCheckStatus(analysis);

    const { error: updateError } = await supabase.from("documents").update({ status, ai_summary: analysis.summary }).eq("id", doc.id).select("id").single();
    if (updateError) throw new Error("Could not save the document check. You may not have permission to edit this case.");
    const issues = analysis.issues.length ? analysis.issues : [{ issue: null as string | null, explanation: analysis.summary }];
    const { error: validationError } = await supabase.from("validation_results").insert(
      issues.map((i) => ({
        case_id: c.id,
        document_id: doc.id,
        doc_type: doc.doc_type,
        status,
        issue: i.issue,
        explanation: i.explanation,
        source: "ai",
        confidence: analysis.confidence,
      })),
    );
    if (validationError) throw new Error("Could not save the readiness result. Please try again.");
    // Replace the previous batch even when there are no actions; the database serializes writes.
    const { error: actionError } = await supabase.rpc("replace_document_actions", {
      _document_id: doc.id,
      _storage_path: doc.storage_path,
      _actions: status === "present" ? [] : analysis.actions,
    });
    if (actionError) throw new Error("Could not update the action checklist. Please re-check the latest file.");
    if (status === "unclear") await supabase.from("cases").update({ needs_human_review: true }).eq("id", c.id);
    await supabase.from("activity_log").insert({
      case_id: c.id,
      actor_id: userId,
      kind: "validation",
      message: `AI checked ${doc.file_name}: ${status.replace("_", " ")}`,
    });
    return { status, summary: analysis.summary, issues: analysis.issues, actions: analysis.actions };
  });
