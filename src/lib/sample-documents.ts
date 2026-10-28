import type { DocStatus } from "./readiness";

export const SAMPLE_NOTE = "Sample document accepted for testing only; not validated for a real claim.";

export function sampleAcceptanceEnabled(testingPhase: boolean, requested: boolean) {
  return testingPhase && requested;
}

export function isMarkedSample(fileName: string, contentMarkedSample: boolean) {
  return contentMarkedSample || /(?:^|[\s_.()-])(?:sample|testing|test)(?=$|[\s_.()-])/i.test(fileName);
}

export interface DocumentAnalysis {
  detected_doc_type: string;
  status: DocStatus;
  confidence: number;
  summary: string;
  issues: { issue: string; explanation: string }[];
  actions: { title: string; detail: string; priority: "high" | "medium" | "low" }[];
}

export function sampleDocumentResult(expectedDocType: string): DocumentAnalysis {
  return { detected_doc_type: expectedDocType, status: "present", confidence: 1, summary: SAMPLE_NOTE, issues: [], actions: [] };
}

export function applySampleAcceptance(analysis: DocumentAnalysis, enabled: boolean, markedSample: boolean): DocumentAnalysis {
  return enabled && markedSample ? sampleDocumentResult(analysis.detected_doc_type) : analysis;
}