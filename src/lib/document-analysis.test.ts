import { describe, expect, it } from "vitest";
import { documentCheckStatus, toResultPoints, type DocumentAnalysis } from "./document-analysis";

const sample: DocumentAnalysis = {
  is_sample: true, detected_doc_type: "id_proof", status: "needs_attention", confidence: 0.9,
  summary: "Patient name differs", issues: [{ issue: "Name mismatch", explanation: "Check the patient name" }], actions: [],
};

describe("normal readiness checks for sample documents", () => {
  it("does not automatically accept a sample with invalid details", () => {
    expect(documentCheckStatus(sample)).toBe("needs_attention");
  });
  it("does not reject a readable consistent document solely for its sample label", () => {
    expect(documentCheckStatus({ ...sample, status: "present" })).toBe("present");
  });
  it("routes low-confidence sample results to human review", () => {
    expect(documentCheckStatus({ ...sample, status: "present", confidence: 0.4 })).toBe("unclear");
  });
  it("keeps a wrong document type missing even on a sample", () => {
    expect(documentCheckStatus({ ...sample, status: "missing", confidence: 0.4 })).toBe("missing");
  });
});