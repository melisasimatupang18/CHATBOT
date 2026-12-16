import type {
  AccessMode,
  KnowledgeChunk,
  SourceReference,
  UserRole,
} from "@/types";
import { APP_CONFIG } from "@/lib/config";
import { filterEligibleChunks } from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";

export interface RetrievedChunkResult {
  chunk: KnowledgeChunk;
  similarity: number;
}

/**
 * Menghitung cosine similarity antara dua vektor berdimensi sama.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) {
    return 0;
  }

  return dot / denominator;
}

function buildExcerpt(content: string, maxLength = 260): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

/**
 * Mencari maksimal 5 chunk paling relevan berdasarkan cosine similarity,
 * setelah menerapkan filter akses dan status Published di sisi server.
 */
export function retrieveRelevantChunks(options: {
  queryEmbedding: number[];
  mode: AccessMode;
  role: UserRole;
  topK?: number;
  minScore?: number;
  chunksOverride?: KnowledgeChunk[];
}): {
  matches: RetrievedChunkResult[];
  references: SourceReference[];
} {
  const topK = Math.min(
    options.topK ?? APP_CONFIG.retrieval.maxChunks,
    APP_CONFIG.retrieval.maxChunks
  );
  const minScore =
    options.minScore ?? APP_CONFIG.retrieval.minSimilarityScore;

  const sourceChunks =
    options.chunksOverride ?? loadKnowledgeIndex().chunks;

  const eligibleChunks = filterEligibleChunks(
    sourceChunks,
    options.mode,
    options.role
  );

  const scored = eligibleChunks
    .map((chunk) => ({
      chunk,
      similarity: cosineSimilarity(options.queryEmbedding, chunk.embedding),
    }))
    .filter((item) => item.similarity >= minScore)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);

  const references: SourceReference[] = scored.map(({ chunk, similarity }) => ({
    chunkId: chunk.chunkId,
    documentId: chunk.documentId,
    documentTitle: chunk.documentTitle,
    documentNumber: chunk.documentNumber,
    category: chunk.category,
    accessMode: chunk.accessMode,
    version: chunk.version,
    effectiveDate: chunk.effectiveDate,
    workUnit: chunk.workUnit,
    pageNumber: chunk.pageNumber,
    sectionOrArticle: chunk.sectionOrArticle,
    similarity: Number(similarity.toFixed(4)),
    excerpt: buildExcerpt(chunk.content),
  }));

  return { matches: scored, references };
}
