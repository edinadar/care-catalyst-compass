type ActionLike = {
  id: string;
  title: string;
  done: boolean;
  created_at: string;
  document_id: string | null;
};
type DocumentLike = { id: string; doc_type: string; status: string; created_at: string };

/** Keep outstanding actions for the current document of each type, newest duplicate first. */
export function currentActionItems<T extends ActionLike>(actions: T[], documents: DocumentLike[]): T[] {
  const latestDocuments = new Map<string, DocumentLike>();
  for (const doc of documents) {
    const previous = latestDocuments.get(doc.doc_type);
    if (!previous || previous.created_at < doc.created_at) latestDocuments.set(doc.doc_type, doc);
  }
  const activeIds = new Set([...latestDocuments.values()].filter((doc) => doc.status !== "present").map((doc) => doc.id));
  const seen = new Set<string>();
  return [...actions].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)).filter((action) => {
    if (action.document_id && !activeIds.has(action.document_id)) return false;
    const key = action.title.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return !action.done;
  });
}