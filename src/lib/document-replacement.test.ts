import { describe, expect, it, vi } from "vitest";
import { replaceUploadedDocument } from "./document-replacement";

const target = { id: "saved-document", doc_type: "insurance_card", storage_path: "case/old.pdf" };

describe("re-upload replacement", () => {
  it("replaces the selected document with the latest file without adding a document", async () => {
    const documents = [target, { id: "other-document", doc_type: "id_proof", storage_path: "case/id.png" }];
    const calls: string[] = [];
    const result = await replaceUploadedDocument(target, {
      uploadFile: async () => { calls.push("upload"); },
      updateDocument: async (id) => {
        calls.push(`update:${id}`);
        const index = documents.findIndex((document) => document.id === id);
        const existing = documents[index];
        if (!existing) throw new Error("Document not found");
        documents[index] = { ...existing, storage_path: "case/latest.pdf" };
      },
      removeNewFile: vi.fn(),
      removeChecks: async (id) => { calls.push(`checks:${id}`); },
      removeOldFile: async (path) => { calls.push(`remove:${path}`); },
    });
    expect(documents).toHaveLength(2);
    expect(documents[0]).toEqual({ ...target, storage_path: "case/latest.pdf" });
    expect(documents[1]?.storage_path).toBe("case/id.png");
    expect(result.documentId).toBe("saved-document");
    expect(calls).toEqual(["upload", "update:saved-document", "checks:saved-document", "remove:case/old.pdf"]);
  });

  it("keeps the original when the new file fails to upload", async () => {
    const updateDocument = vi.fn();
    const removeOldFile = vi.fn();
    await expect(replaceUploadedDocument(target, {
      uploadFile: async () => { throw new Error("Upload failed"); },
      updateDocument, removeOldFile, removeNewFile: vi.fn(), removeChecks: vi.fn(),
    })).rejects.toThrow("Upload failed");
    expect(updateDocument).not.toHaveBeenCalled();
    expect(removeOldFile).not.toHaveBeenCalled();
  });

  it("removes only the new file if replacing the saved row is denied", async () => {
    const removeNewFile = vi.fn(async () => undefined);
    const removeChecks = vi.fn();
    const removeOldFile = vi.fn();
    await expect(replaceUploadedDocument(target, {
      uploadFile: async () => undefined,
      updateDocument: async () => { throw new Error("Not permitted"); },
      removeNewFile, removeChecks, removeOldFile,
    })).rejects.toThrow("Not permitted");
    expect(removeNewFile).toHaveBeenCalledOnce();
    expect(removeChecks).not.toHaveBeenCalled();
    expect(removeOldFile).not.toHaveBeenCalled();
  });

  it("keeps the replacement available for analysis if old-file cleanup fails", async () => {
    const result = await replaceUploadedDocument(target, {
      uploadFile: async () => undefined,
      updateDocument: async () => undefined,
      removeNewFile: vi.fn(),
      removeChecks: async () => undefined,
      removeOldFile: async () => { throw new Error("Cleanup failed"); },
    });
    expect(result).toEqual({ documentId: "saved-document", oldFileRemoved: false });
  });
});