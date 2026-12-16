import fs from "fs";
import type { KnowledgeBaseIndex } from "@/types";
import { APP_CONFIG, isPublicOnlyDeployment } from "@/lib/config";

interface CachedIndex {
  mtimeMs: number;
  publicOnly: boolean;
  data: KnowledgeBaseIndex;
}

let cached: CachedIndex | null = null;

function createEmptyIndex(): KnowledgeBaseIndex {
  return {
    schemaVersion: "1.0.0",
    generatedAt: new Date(0).toISOString(),
    stats: {
      totalManifestDocuments: 0,
      publishedDocuments: 0,
      indexedDocuments: 0,
      skippedUnpublished: 0,
      needsOcrDocuments: 0,
      failedDocuments: 0,
      totalChunks: 0,
      embeddingModel: "gemini-embedding-001",
      embeddingDimensions: 768,
      targetChunkTokens: APP_CONFIG.chunking.targetTokens,
      chunkOverlapTokens: APP_CONFIG.chunking.overlapTokens,
      buildDurationMs: 0,
      publicOnlyBuild: isPublicOnlyDeployment(),
    },
    documents: [],
    processingReport: [],
    chunks: [],
  };
}

/**
 * Membaca knowledge index JSON secara sinkron dengan caching di memori server.
 * Tidak menulis apa pun ke filesystem runtime (kompatibel penuh dengan Vercel).
 */
export function loadKnowledgeIndex(): KnowledgeBaseIndex {
  const indexPath = APP_CONFIG.generatedIndexPath;
  const publicOnly = isPublicOnlyDeployment();

  if (!fs.existsSync(indexPath)) {
    return createEmptyIndex();
  }

  const stat = fs.statSync(indexPath);
  if (
    cached &&
    cached.mtimeMs === stat.mtimeMs &&
    cached.publicOnly === publicOnly
  ) {
    return cached.data;
  }

  const raw = fs.readFileSync(indexPath, "utf8");
  const parsed = JSON.parse(raw) as KnowledgeBaseIndex;

  if (publicOnly) {
    const filtered: KnowledgeBaseIndex = {
      ...parsed,
      documents: parsed.documents.filter((d) => d.accessMode === "PUBLIC"),
      processingReport: parsed.processingReport.filter(
        (r) => r.accessMode === "PUBLIC"
      ),
      chunks: parsed.chunks.filter((c) => c.accessMode === "PUBLIC"),
    };
    cached = { mtimeMs: stat.mtimeMs, publicOnly, data: filtered };
    return filtered;
  }

  cached = { mtimeMs: stat.mtimeMs, publicOnly, data: parsed };
  return parsed;
}

export function clearKnowledgeIndexCache(): void {
  cached = null;
}
