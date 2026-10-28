export type ReplacementTarget = { id: string; doc_type: string; storage_path: string | null };

type ReplacementOperations = {
  uploadFile: () => Promise<void>;
  updateDocument: (id: string) => Promise<void>;
  removeNewFile: () => Promise<void>;
  removeChecks: (id: string) => Promise<void>;
  removeOldFile: (path: string) => Promise<void>;
};

// Keep the existing row and file until the new upload and row update succeed.
export async function replaceUploadedDocument(target: ReplacementTarget, operations: ReplacementOperations) {
  if (!target.storage_path) throw new Error("This document has no saved file to replace.");
  await operations.uploadFile();
  try {
    await operations.updateDocument(target.id);
  } catch (error) {
    await operations.removeNewFile().catch(() => undefined);
    throw error;
  }
  await operations.removeChecks(target.id);
  let oldFileRemoved = true;
  try {
    await operations.removeOldFile(target.storage_path);
  } catch {
    oldFileRemoved = false;
  }
  return { documentId: target.id, oldFileRemoved };
}