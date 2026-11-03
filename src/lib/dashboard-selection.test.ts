import { describe, expect, it } from "vitest";
import { canDeleteDashboardCase, dashboardSelection } from "./dashboard-selection";

describe("Dashboard selection", () => {
  const rows = [{ id: "a", score: 25 }, { id: "b", score: 100 }, { id: "demo", score: 50 }];
  it("shows all visible cases when nothing is selected", () => {
    expect(dashboardSelection(rows, new Set(), r => r.id).scope).toEqual(rows);
  });
  it("scopes summaries and details to one selected case", () => {
    const result = dashboardSelection(rows, new Set(["b"]), r => r.id);
    expect(result.scope).toEqual([{ id: "b", score: 100 }]);
    expect(result.selectedRows).toEqual(result.scope);
  });
  it("scopes to multiple selected cases including the demo", () => {
    expect(dashboardSelection(rows, new Set(["a", "demo"]), r => r.id).scope).toEqual([rows[0], rows[2]]);
  });
  it("ignores hidden or removed selected cases", () => {
    expect(dashboardSelection(rows, new Set(["hidden"]), r => r.id)).toEqual({ selectedRows: [], scope: rows });
  });
  it("never allows deleting a selected demo even as admin", () => {
    expect(canDeleteDashboardCase({ is_demo: true, patient_user_id: "owner" }, "owner", true)).toBe(false);
  });
  it("only lets owners or admins delete non-demo cases", () => {
    const c = { is_demo: false, patient_user_id: "owner" };
    expect(canDeleteDashboardCase(c, "other", false)).toBe(false);
    expect(canDeleteDashboardCase(c, "owner", false)).toBe(true);
    expect(canDeleteDashboardCase(c, "other", true)).toBe(true);
  });
});