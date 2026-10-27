import { describe, it, expect } from "vitest";
import { evaluateChecklist, readinessScore, needsHumanReview, nextCaseStatus, ACCEPTED_MIME } from "./readiness";

const items = [
  { doc_type: "insurance_card", label: "Card", required: true },
  { doc_type: "id_proof", label: "ID", required: true },
  { doc_type: "cost_estimate", label: "Estimate", required: true },
  { doc_type: "reports", label: "Reports", required: false },
];

describe("readiness rules", () => {
  it("marks required documents with no validation as Missing", () => {
    const rows = evaluateChecklist(items, [{ doc_type: "insurance_card", status: "present", created_at: "2026-01-01" }]);
    expect(rows.find((r) => r.doc_type === "cost_estimate")?.status).toBe("missing");
    expect(rows).toHaveLength(3);
  });

  it("uses the latest validation for a document type", () => {
    const rows = evaluateChecklist(items, [
      { doc_type: "id_proof", status: "unclear", created_at: "2026-01-01" },
      { doc_type: "id_proof", status: "present", created_at: "2026-01-02" },
    ]);
    expect(rows.find((r) => r.doc_type === "id_proof")?.status).toBe("present");
  });

  it("scores present 1, attention/unclear 0.5, missing 0", () => {
    expect(
      readinessScore([
        { doc_type: "a", label: "", status: "present" },
        { doc_type: "b", label: "", status: "unclear" },
        { doc_type: "c", label: "", status: "missing" },
        { doc_type: "d", label: "", status: "needs_attention" },
      ]),
    ).toBe(50);
  });

  it("routes any Unclear document to human review", () => {
    expect(needsHumanReview([{ doc_type: "a", label: "", status: "unclear" }])).toBe(true);
    expect(needsHumanReview([{ doc_type: "a", label: "", status: "needs_attention" }])).toBe(false);
  });

  it("is ready for review only when everything is Present", () => {
    expect(nextCaseStatus([{ doc_type: "a", label: "", status: "present" }])).toBe("ready_for_review");
    expect(nextCaseStatus([{ doc_type: "a", label: "", status: "needs_attention" }])).toBe("documents_pending");
  });

  it("accepts only PDF, JPG and PNG", () => {
    expect(ACCEPTED_MIME).toEqual(["application/pdf", "image/jpeg", "image/png"]);
  });
});

import { mergeChecklists } from "./readiness";
describe("checklist auto-population", () => {
  const lists = [
    { entity_name: "Max Healthcare", checklist_items: [{ doc_type: "id_proof", label: "ID", required: true }, { doc_type: "cost_estimate", label: "Estimate", required: true }] },
    { entity_name: "AuroraCare Health Insurance", checklist_items: [{ doc_type: "id_proof", label: "KYC", required: true }, { doc_type: "reports", label: "Reports", required: true }] },
    { entity_name: "Other Insurer", checklist_items: [{ doc_type: "prescription", label: "Rx", required: true }] },
  ];
  it("combines only the chosen hospital and insurer, one row per document", () => {
    const rows = mergeChecklists(lists, ["Max Healthcare", "auroracare health insurance", null]);
    expect(rows.map((r) => r.doc_type).sort()).toEqual(["cost_estimate", "id_proof", "reports"]);
    expect(rows.find((r) => r.doc_type === "id_proof")?.sources).toEqual(["Max Healthcare", "AuroraCare Health Insurance"]);
  });
  it("is empty when nothing matches", () => {
    expect(mergeChecklists(lists, ["Unknown"])).toEqual([]);
  });
});
