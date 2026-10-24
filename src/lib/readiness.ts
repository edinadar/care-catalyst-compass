// Pure readiness rules shared by the Readiness Checker and dashboard.
export type DocStatus = "present" | "missing" | "needs_attention" | "unclear";

export const STATUS_LABEL: Record<DocStatus, string> = {
  present: "Present",
  missing: "Missing",
  needs_attention: "Needs Attention",
  unclear: "Unclear",
};

export const DOC_TYPES: { value: string; label: string }[] = [
  { value: "insurance_card", label: "Insurance card" },
  { value: "id_proof", label: "Photo ID" },
  { value: "preauth_form", label: "Pre-authorisation form" },
  { value: "prescription", label: "Prescription / admission advice" },
  { value: "reports", label: "Medical reports" },
  { value: "cost_estimate", label: "Cost estimate" },
];
export const docTypeLabel = (v: string) => DOC_TYPES.find((d) => d.value === v)?.label ?? v;

export interface ChecklistItemLike {
  doc_type: string;
  label: string;
  required: boolean;
}
export interface ValidationLike {
  doc_type: string;
  status: DocStatus;
  created_at: string;
}

export interface ReadinessRow {
  doc_type: string;
  label: string;
  status: DocStatus;
}

/** Latest validation per doc type wins; required items with nothing are Missing. */
export function evaluateChecklist(items: ChecklistItemLike[], validations: ValidationLike[]): ReadinessRow[] {
  const latest = new Map<string, ValidationLike>();
  for (const v of validations) {
    const cur = latest.get(v.doc_type);
    if (!cur || cur.created_at < v.created_at) latest.set(v.doc_type, v);
  }
  return items
    .filter((i) => i.required)
    .map((i) => ({ doc_type: i.doc_type, label: i.label, status: latest.get(i.doc_type)?.status ?? "missing" }));
}

/** Score: Present = 1, Needs Attention / Unclear = 0.5, Missing = 0. */
export function readinessScore(rows: ReadinessRow[]): number {
  if (rows.length === 0) return 0;
  const pts = rows.reduce((s, r) => s + (r.status === "present" ? 1 : r.status === "missing" ? 0 : 0.5), 0);
  return Math.round((pts / rows.length) * 100);
}

/** Any Unclear item routes the case to a human reviewer. */
export function needsHumanReview(rows: ReadinessRow[]): boolean {
  return rows.some((r) => r.status === "unclear");
}

/** Ready for review only when every required document is Present. */
export function nextCaseStatus(rows: ReadinessRow[]): "ready_for_review" | "documents_pending" {
  return rows.length > 0 && rows.every((r) => r.status === "present") ? "ready_for_review" : "documents_pending";
}

export const CASE_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  documents_pending: "Documents pending",
  ready_for_review: "Ready for review",
  under_review: "Under review",
  needs_info: "More info needed",
  review_complete: "Review complete",
};

export const ACCEPTED_MIME = ["application/pdf", "image/jpeg", "image/png"];
