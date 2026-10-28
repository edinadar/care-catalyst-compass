import { describe, expect, it, vi } from "vitest";
import { deleteUploadedDocuments } from "./document-deletion";

describe("uploaded document deletion", () => {
  it("removes multiple selected files and their checks before removing records", async () => {
    const calls: unknown[] = [];
    await deleteUploadedDocuments([
      { id: "a", storage_path: "case/a.png" },
      { id: "b", storage_path: "case/b.pdf" },
      { id: "demo", storage_path: null },
    ], {
      removeFiles: async (paths) => { calls.push(["files", paths]); },
      removeChecks: async (ids) => { calls.push(["checks", ids]); },
      removeRecords: async (ids) => { calls.push(["records", ids]); },
    });
    expect(calls).toEqual([
      ["files", ["case/a.png", "case/b.pdf"]],
      ["checks", ["a", "b"]],
      ["records", ["a", "b"]],
    ]);
  });
  it("keeps records when file removal fails", async () => {
    const removeChecks = vi.fn();
    const removeRecords = vi.fn();
    await expect(deleteUploadedDocuments([{ id: "a", storage_path: "case/a.png" }], {
      removeFiles: async () => { throw new Error("Not permitted"); },
      removeChecks,
      removeRecords,
    })).rejects.toThrow("Not permitted");
    expect(removeChecks).not.toHaveBeenCalled();
    expect(removeRecords).not.toHaveBeenCalled();
  });
});