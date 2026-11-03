import { describe, expect, it } from "vitest";
import { sortTableRows } from "./table-sort";

describe("Case table sorting", () => {
  it("sorts text ascending and descending without changing source rows", () => {
    const rows = ["Zara", "Anita", "Meena"];
    expect(sortTableRows(rows, v => v, "asc")).toEqual(["Anita", "Meena", "Zara"]);
    expect(sortTableRows(rows, v => v, "desc")).toEqual(["Zara", "Meena", "Anita"]);
    expect(rows).toEqual(["Zara", "Anita", "Meena"]);
  });
  it("sorts readiness numerically", () => {
    expect(sortTableRows([100, 9, 83], v => v, "asc")).toEqual([9, 83, 100]);
    expect(sortTableRows([100, 9, 83], v => v, "desc")).toEqual([100, 83, 9]);
  });
  it("sorts admission dates chronologically and leaves missing values last", () => {
    const dates = [null, "2026-11-03", "2026-01-15"];
    expect(sortTableRows(dates, v => v, "asc")).toEqual(["2026-01-15", "2026-11-03", null]);
    expect(sortTableRows(dates, v => v, "desc")).toEqual(["2026-11-03", "2026-01-15", null]);
  });
});