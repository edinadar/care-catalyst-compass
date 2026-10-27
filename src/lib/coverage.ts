export type CoverageRow = {
  tpa: string;
  insurer: string;
  procedure_code: string;
  coverage_procedures: { name: string };
};
export type CoverageSelection = { tpa: string; insurer: string; procedure_name: string };
export const UNSUPPORTED_COVERAGE = "Unsupported selection: this TPA, insurer and procedure combination is not listed in the uploaded coverage file. Select a listed combination before requesting a claim or review.";
export const uniqueOptions = (values: string[]) => [...new Set(values)].sort();
export const insurerOptions = (rows: CoverageRow[], tpa: string) => uniqueOptions(rows.filter((r) => r.tpa === tpa).map((r) => r.insurer));
export const procedureOptions = (rows: CoverageRow[], tpa: string, insurer: string) => uniqueOptions(rows.filter((r) => r.tpa === tpa && r.insurer === insurer).map((r) => r.coverage_procedures.name));
export function isSupportedCoverage(rows: CoverageRow[], selection: { tpa?: string | null; insurer?: string | null; procedure_name?: string | null }) {
  return rows.some((r) => r.tpa === selection.tpa && r.insurer === selection.insurer && r.coverage_procedures.name === selection.procedure_name);
}
export function changeCoverage(selection: CoverageSelection, field: keyof CoverageSelection, value: string): CoverageSelection {
  if (field === "tpa") return { tpa: value, insurer: "", procedure_name: "" };
  if (field === "insurer") return { ...selection, insurer: value, procedure_name: "" };
  return { ...selection, procedure_name: value };
}