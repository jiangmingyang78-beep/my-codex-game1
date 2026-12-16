import { buildIndex } from "./search.js";

export function createKnowledgeIndex(knowledge) {
  const docsById = new Map(knowledge.docs.map((doc) => [doc.id, doc]));
  return {
    docsById,
    searchIndex: buildIndex(knowledge),
    doc: (id) => docsById.get(id),
  };
}
