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

describe("check result bullet points", () => {
  it("gives each sentence its own point", () => {
    expect(
      toResultPoints(
        "The BRT Nation Photo ID card is on the provided accepted list. The photograph and details are readable, and the name Meena Kumari matches the case. No expiry date or visible inconsistency is shown. This readiness check does not verify authenticity or identity with the issuing authority.",
      ),
    ).toEqual([
      "The BRT Nation Photo ID card is on the provided accepted list.",
      "The photograph and details are readable, and the name Meena Kumari matches the case.",
      "No expiry date or visible inconsistency is shown.",
      "This readiness check does not verify authenticity or identity with the issuing authority.",
    ]);
  });
  it("splits a semicolon clause into its own point", () => {
    expect(toResultPoints("The card shows SH/2026/0001001, while your case lists MK1234; the different policyholder name alone is not a mismatch.")).toEqual([
      "The card shows SH/2026/0001001, while your case lists MK1234;",
      "the different policyholder name alone is not a mismatch.",
    ]);
  });
  it("does not split after an abbreviation such as Dr.", () => {
    expect(toResultPoints("The form is signed by Dr. Rao. It is readable.")).toEqual([
      "The form is signed by Dr. Rao.",
      "It is readable.",
    ]);
  });
  it("keeps an already bulleted message as separate points", () => {
    expect(toResultPoints("- Policy number visible\n- Signed and stamped by hospital")).toEqual([
      "Policy number visible",
      "Signed and stamped by hospital",
    ]);
  });
  it("returns no points for a blank message", () => {
    expect(toResultPoints("   ")).toEqual([]);
    expect(toResultPoints(null)).toEqual([]);
  });
});