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

/** Document types a claim may proceed without; they never count as Missing. */
export const OPTIONAL_DOC_TYPES = ["preauth_form", "cost_estimate"];
export const isOptionalDocType = (v: string) => OPTIONAL_DOC_TYPES.includes(v);

export interface ChecklistItemLike {
  doc_type: string;
  label: string;
  required: boolean;
  guidance?: string | null;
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
  optional?: boolean;
}

/** Latest validation per doc type wins; required items with nothing are Missing. Optional types are always listed but never block readiness. */
export function evaluateChecklist(items: ChecklistItemLike[], validations: ValidationLike[]): ReadinessRow[] {
  const latest = new Map<string, ValidationLike>();
  for (const v of validations) {
    const cur = latest.get(v.doc_type);
    if (!cur || cur.created_at < v.created_at) latest.set(v.doc_type, v);
  }
  return items
    .filter((i) => i.required || isOptionalDocType(i.doc_type))
    .map((i) => ({
      doc_type: i.doc_type,
      label: i.label,
      status: latest.get(i.doc_type)?.status ?? "missing",
      optional: isOptionalDocType(i.doc_type),
    }));
}

/** Score: Present = 1, Needs Attention / Unclear = 0.5, Missing = 0. Uploaded optional documents count; missing ones do not. */
export function readinessScore(rows: ReadinessRow[]): number {
  const counted = rows.filter((r) => !(r.optional && r.status === "missing"));
  if (counted.length === 0) return 0;
  const pts = counted.reduce((s, r) => s + (r.status === "present" ? 1 : r.status === "missing" ? 0 : 0.5), 0);
  return Math.round((pts / counted.length) * 100);
}

/** Any Unclear item routes the case to a human reviewer. */
export function needsHumanReview(rows: ReadinessRow[]): boolean {
  return rows.some((r) => r.status === "unclear");
}

/** Ready for review only when every required document is Present; missing optional documents do not hold the case back. */
export function nextCaseStatus(rows: ReadinessRow[]): "ready_for_review" | "documents_pending" {
  const needed = rows.filter((r) => !(r.optional && r.status === "missing"));
  return needed.length > 0 && needed.every((r) => r.status === "present") ? "ready_for_review" : "documents_pending";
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

/** Combine insurer checklists for a case; one row per document type, required if any list requires it. */
export function mergeChecklists<T extends ChecklistItemLike & { checklist_entity?: string }>(
  lists: { entity_name: string; checklist_items: T[] }[],
  entities: (string | null | undefined)[],
): (ChecklistItemLike & { sources: string[] })[] {
  const wanted = entities.filter(Boolean).map((e) => e!.trim().toLowerCase());
  const map = new Map<string, ChecklistItemLike & { sources: string[] }>();
  for (const l of lists) {
    if (!wanted.includes(l.entity_name.toLowerCase())) continue;
    for (const i of l.checklist_items) {
      const cur = map.get(i.doc_type);
      if (cur) {
        cur.required ||= i.required;
        if (!cur.guidance && i.guidance) cur.guidance = i.guidance;
        if (!cur.sources.includes(l.entity_name)) cur.sources.push(l.entity_name);
      } else
        map.set(i.doc_type, {
          doc_type: i.doc_type,
          label: i.label,
          required: i.required,
          guidance: i.guidance ?? null,
          sources: [l.entity_name],
        });
    }
  }
  return [...map.values()];
}

/** Photo ID documents accepted in a pre-authorisation file. */
export const APPROVED_ID_TYPES = [
  "Aadhaar card",
  "PAN card",
  "Passport",
  "Voter ID card",
  "BRT Nation Photo ID card",
];

/** Compare ID names ignoring case, punctuation, spacing and id / identity wording. */
function normalizeIdName(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\bid\b/g, "identity");
}

/** True when the ID name is on the approved list. */
export function isApprovedIdType(name: string): boolean {
  const wanted = normalizeIdName(name);
  return !!wanted && APPROVED_ID_TYPES.some((id) => normalizeIdName(id) === wanted);
}

/** Which approved ID a piece of free text (e.g. an AI summary) names, or null. */
export function matchApprovedIdType(text: string): string | null {
  const hay = normalizeIdName(text);
  return APPROVED_ID_TYPES.find((id) => hay.includes(normalizeIdName(id))) ?? null;
}

/** The approved photo IDs as one sentence, for the UI and the AI check. */
export function approvedIdListText(): string {
  return APPROVED_ID_TYPES.join(", ");
}
