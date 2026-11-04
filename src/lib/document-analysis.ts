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

const ABBREVIATIONS = new Set([
  "no", "nos", "vs", "etc", "eg", "ie", "dr", "mr", "mrs", "ms", "prof", "inc", "ltd", "co",
  "jr", "sr", "approx", "fig", "ref", "st", "rd", "min", "max", "dept", "univ",
  ..."abcdefghijklmnopqrstuvwxyz".split(""),
]);

const TERMINATORS = new Set([".", "!", "?", ";"]);

// Hide generic caveats in previously saved checks, without hiding concrete document issues.
const AUTHENTICITY_CAVEAT = /\b(?:does\s+not|do\s+not|cannot|can\s+not|can't|doesn't|not\s+able\s+to)\s+(?:independently\s+)?(?:verify|establish|confirm|validate|authenticate)\b[^.!?;]*\b(?:authenticity|identity\s+with\s+(?:the|an)\s+issuing\s+authority)\b/i;

function splitSentences(line: string): string[] {
  const points: string[] = [];
  let start = 0;
  for (let i = 0; i < line.length; i++) {
    const char = line[i] ?? "";
    if (!TERMINATORS.has(char)) continue;
    const rest = line.slice(i + 1);
    if (!/^\s/.test(rest)) continue;
    const next = rest.trimStart()[0];
    if (!next) continue;
    const before = line.slice(start, i + 1).trim();
    const word = (before.match(/([A-Za-z.]+)\.?$/)?.[1] ?? "").replace(/\.$/, "").toLowerCase();
    if (ABBREVIATIONS.has(word)) continue;
    // A semicolon always reads as a new point; a full stop only when the next point starts a new sentence.
    if (char !== ";" && !/[A-Z("'“[(]/.test(next)) continue;
    points.push(before);
    start = i + 1;
  }
  const tail = line.slice(start).trim();
  if (tail) points.push(tail);
  return points;
}

/** Break a document check message into short bullet points: one per sentence, semicolon clause or existing line. */
export function toResultPoints(text: string | null | undefined): string[] {
  const clean = (text ?? "").replace(/\r/g, "").trim();
  if (!clean) return [];
  return clean
    .split(/\n+/)
    .flatMap((line) => splitSentences(line.replace(/^\s*(?:[-*•]\s*)+/, "")))
    .map((point) => point.trim())
    .filter((point) => Boolean(point) && !AUTHENTICITY_CAVEAT.test(point));
}