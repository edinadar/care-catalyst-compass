import type { DocStatus } from "./readiness";

export interface DocumentAnalysis {
  is_sample?: boolean;
  detected_doc_type: string;
  status: DocStatus;
  confidence: number;
  summary: string;
  issues: { issue: string; explanation: string }[];
  actions: { title: string; detail: string; priority: "high" | "medium" | "low" }[];
}

export function documentCheckStatus(analysis: DocumentAnalysis): DocStatus {
  return analysis.confidence < 0.5 && analysis.status !== "missing" ? "unclear" : analysis.status;
}