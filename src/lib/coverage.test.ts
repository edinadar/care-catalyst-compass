import { describe, expect, it } from "vitest";
import { changeCoverage, insurerOptions, isSupportedCoverage, procedureOptions } from "./coverage";
const rows = [
  { tpa: "HealthBridge TPA", insurer: "Star Health", procedure_code: "PRC-001", coverage_procedures: { name: "Cataract surgery" } },
  { tpa: "MediLink Services TPA", insurer: "HDFC ERGO (group policies only)", procedure_code: "PRC-008", coverage_procedures: { name: "Knee replacement" } },
];
describe("exact uploaded coverage rules", () => {
  it("deduplicates insurer choices and never adds unlisted insurers", () => {
    expect(insurerOptions([...rows, rows[0] as typeof rows[number]], "HealthBridge TPA")).toEqual(["Star Health"]);
    expect(insurerOptions(rows, "Unknown TPA")).toEqual([]);
  });
  it("limits procedures to the selected TPA and insurer", () => {
    expect(procedureOptions(rows, "HealthBridge TPA", "Star Health")).toEqual(["Cataract surgery"]);
    expect(isSupportedCoverage(rows, { tpa: "HealthBridge TPA", insurer: "Star Health", procedure_name: "Knee replacement" })).toBe(false);
  });
  it("retains group-only qualifiers rather than inferring broader coverage", () => {
    expect(procedureOptions(rows, "MediLink Services TPA", "HDFC ERGO")).toEqual([]);
    expect(isSupportedCoverage(rows, { tpa: "MediLink Services TPA", insurer: "HDFC ERGO (group policies only)", procedure_name: "Knee replacement" })).toBe(true);
  });
  it("rejects missing selections", () => {
    expect(isSupportedCoverage(rows, { tpa: "HealthBridge TPA", insurer: "Star Health" })).toBe(false);
  });
  it("clears insurer and procedure when the TPA changes", () => {
    expect(changeCoverage({ tpa: "HealthBridge TPA", insurer: "Star Health", procedure_name: "Cataract surgery" }, "tpa", "MediLink Services TPA")).toEqual({ tpa: "MediLink Services TPA", insurer: "", procedure_name: "" });
  });
  it("clears procedure when the insurer changes", () => {
    expect(changeCoverage({ tpa: "HealthBridge TPA", insurer: "Star Health", procedure_name: "Cataract surgery" }, "insurer", "Niva Bupa").procedure_name).toBe("");
  });
  it("preserves saved details when dependent dropdowns emit empty values", () => {
    const saved = { tpa: "SafeClaim TPA", insurer: "HDFC ERGO (group policies only)", procedure_name: "Hernia repair" };
    for (const field of ["tpa", "insurer", "procedure_name"] as const) {
      expect(changeCoverage(saved, field, "")).toEqual(saved);
    }
  });
});