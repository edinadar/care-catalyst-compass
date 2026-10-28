export const MAX_FILES_PER_DOCUMENT_TYPE = 5;

type SavedFile = { doc_type: string; storage_path: string | null };

export function uploadedFileCount(documents: readonly SavedFile[], docType: string) {
  return documents.filter((document) => document.doc_type === docType && Boolean(document.storage_path)).length;
}

export function canUploadDocument(documents: readonly SavedFile[], docType: string, isReplacement = false) {
  return isReplacement || uploadedFileCount(documents, docType) < MAX_FILES_PER_DOCUMENT_TYPE;
}