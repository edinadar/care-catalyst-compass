export interface UploadedDocument {
  id: string;
  storage_path: string | null;
}

/** Delete only actual uploads; shared no-file demo rows are not attachments. */
export async function deleteUploadedDocuments(
  documents: UploadedDocument[],
  operations: {
    removeFiles: (paths: string[]) => Promise<void>;
    removeChecks: (ids: string[]) => Promise<void>;
    removeRecords: (ids: string[]) => Promise<void>;
  },
) {
  const uploads = documents.filter((doc) => doc.storage_path);
  if (!uploads.length) return;
  const paths = uploads.flatMap((doc) => doc.storage_path ? [doc.storage_path] : []);
  const ids = uploads.map((doc) => doc.id);
  await operations.removeFiles(paths);
  // Checks must go first: the existing FK otherwise keeps them with a null document_id.
  await operations.removeChecks(ids);
  await operations.removeRecords(ids);
}