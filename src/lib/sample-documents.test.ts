import { describe, expect, it } from "vitest";
import { applySampleAcceptance, isMarkedSample, sampleAcceptanceEnabled, type DocumentAnalysis } from "./sample-documents";

const normal: DocumentAnalysis = {
  detected_doc_type: "insurance_card", status: "needs_attention", confidence: 0.4,
  summary: "Policy number missing", issues: [{ issue: "Missing policy", explanation: "Add the policy number" }],
  actions: [{ title: "Add policy", detail: "Provide a policy number", priority: "high" }],
};

describe("testing-only sample acceptance", () => {
  it("accepts a sample marker in a filename during testing without issues or actions", () => {
    const result = applySampleAcceptance(normal, true, isMarkedSample("SAMPLE-insurance.png", false));
    expect(result.status).toBe("present");
    expect(result.issues).toEqual([]);
    expect(result.actions).toEqual([]);
  });
  it("accepts a for-testing marker detected in the attachment", () => {
    expect(applySampleAcceptance(normal, true, isMarkedSample("card.png", true)).status).toBe("present");
  });
  it("accepts testing filenames without matching substrings", () => {
    expect(isMarkedSample("card_for_testing.pdf", false)).toBe(true);
    expect(isMarkedSample("test-card.jpg", false)).toBe(true);
    expect(isMarkedSample("latest-card.jpg", false)).toBe(false);
  });
  it("does not bypass validation outside the testing phase even when requested", () => {
    expect(sampleAcceptanceEnabled(false, true)).toBe(false);
    expect(applySampleAcceptance(normal, sampleAcceptanceEnabled(false, true), true)).toEqual(normal);
  });
  it("keeps normal checks when testing acceptance is switched off", () => {
    expect(applySampleAcceptance(normal, sampleAcceptanceEnabled(true, false), true)).toEqual(normal);
  });
  it("does not auto-accept an unmarked document during testing", () => {
    expect(applySampleAcceptance(normal, true, isMarkedSample("insurance-card.pdf", false))).toEqual(normal);
  });
});