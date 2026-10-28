import { describe, expect, it } from "vitest";
import { currentActionItems } from "./action-checklist";

const doc = { id: "id", doc_type: "id_proof", status: "needs_attention", created_at: "2026-10-28T13:00:00Z" };
const action = { id: "old", title: "Upload an accepted photo ID", done: false, created_at: "2026-10-28T13:00:00Z", document_id: "id" };

describe("latest needed action points", () => {
  it("keeps only the latest duplicate action", () => {
    expect(currentActionItems([action, { ...action, id: "new", title: "Upload an accepted photo ID.", created_at: "2026-10-28T14:00:00Z" }], [doc]).map((a) => a.id)).toEqual(["new"]);
  });
  it("removes actions when the latest document is present", () => {
    expect(currentActionItems([action], [{ ...doc, status: "present" }])).toEqual([]);
  });
  it("removes actions from superseded documents", () => {
    expect(currentActionItems([action], [doc, { ...doc, id: "replacement", created_at: "2026-10-28T15:00:00Z" }])).toEqual([]);
  });
  it("removes actions whose document was deleted", () => {
    expect(currentActionItems([action], [])).toEqual([]);
  });
  it("does not revive an older duplicate after the latest action is completed", () => {
    expect(currentActionItems([action, { ...action, id: "new", done: true, created_at: "2026-10-28T14:00:00Z" }], [doc])).toEqual([]);
  });
  it("retains distinct needed actions from other documents and case-level tasks", () => {
    const other = { ...action, id: "other", title: "Get current admission advice", document_id: "rx" };
    const manual = { ...action, id: "manual", title: "Call the hospital", document_id: null };
    expect(currentActionItems([action, other, manual], [doc, { ...doc, id: "rx", doc_type: "prescription" }]).map((a) => a.id).sort()).toEqual(["manual", "old", "other"]);
  });
});