import { describe, expect, it } from "vitest";
import { canUploadDocument, uploadedFileCount } from "./document-upload-limit";

const files = (count: number) => Array.from({ length: count }, (_, i) => ({ doc_type: "prescription", storage_path: `case/${i}.pdf` }));

describe("document type upload limit", () => {
  it("allows a fifth file but refuses a sixth file of the same type", () => {
    expect(canUploadDocument(files(4), "prescription")).toBe(true);
    expect(canUploadDocument(files(5), "prescription")).toBe(false);
  });
  it("gives every document type its own five-file allowance", () => {
    expect(canUploadDocument([...files(5), { doc_type: "id_proof", storage_path: "case/id.pdf" }], "id_proof")).toBe(true);
    expect(uploadedFileCount(files(5), "prescription")).toBe(5);
  });
  it("allows replacements even when five files are saved", () => {
    expect(canUploadDocument(files(5), "prescription", true)).toBe(true);
  });
  it("does not count metadata-only documents as uploaded files", () => {
    expect(canUploadDocument([...files(4), { doc_type: "prescription", storage_path: null }], "prescription")).toBe(true);
  });
});