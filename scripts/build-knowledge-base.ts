import dotenv from "dotenv";
import fs from "fs/promises";
import path from "path";
import type {
  KnowledgeBaseIndex,
  KnowledgeChunk,
  KnowledgeDocumentRecord,
} from "@/types";
import { APP_CONFIG, getGeminiConfig, isPublicOnlyDeployment } from "@/lib/config";
import { createDocumentEmbeddingsBatch } from "@/lib/gemini/embedding";
import { loadAndValidateManifest } from "@/lib/knowledge/manifest";
import { extractAllDocuments } from "./extract-documents";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function main() {
  const startTime = Date.now();
  const args = new Set(process.argv.slice(2));
  const publicOnly = args.has("--public-only") || isPublicOnlyDeployment();
  const dryRun = args.has("--dry-run");

  console.log("=== BUILD KNOWLEDGE BASE BAPPEDALITBANG ===");
  console.log(
    `Mode Build: ${publicOnly ? "PUBLIC ONLY" : "FULL (INTERNAL + PUBLIC)"}${
      dryRun ? " [DRY RUN]" : ""
    }`
  );

  const validation = await loadAndValidateManifest();
  if (!validation.valid || !validation.manifest) {
    console.error("Validasi manifest gagal:");
    for (const err of validation.errors) {
      console.error(`  [ERR] ${err}`);
    }
    process.exit(1);
  }

  const { embeddingModel, embeddingDimensions, apiKey } = getGeminiConfig();

  if (!dryRun && (!apiKey || apiKey === "your_gemini_api_key_here")) {
    console.error(
      "\n[ERR] GEMINI_API_KEY belum dikonfigurasi! Set GEMINI_API_KEY pada .env.local atau environment variable sebelum menjalankan kb:build."
    );
    console.error(
      'Untuk menguji ekstraksi & chunking tanpa API key, jalankan: npx tsx scripts/build-knowledge-base.ts --dry-run'
    );
    process.exit(1);
  }

  const { results, totalManifestDocuments } = await extractAllDocuments({
    publicOnly,
  });

  const manifestMap = new Map(
    validation.manifest.documents.map((d) => [d.id, d])
  );

  const pendingChunks: Array<{
    baseChunk: KnowledgeChunk extends infer T
      ? Omit<T & KnowledgeChunk, "embedding">
      : never;
  }> = [];

  for (const item of results) {
    if (item.info.processingState === "success") {
      for (const c of item.chunks) {
        pendingChunks.push({ baseChunk: c });
      }
    }
  }

  console.log(
    `Total chunk Published siap di-embed: ${pendingChunks.length} (Model: ${embeddingModel}, Dimensi: ${embeddingDimensions})`
  );

  let embeddedChunks: KnowledgeChunk[] = [];
  if (!dryRun && pendingChunks.length > 0) {
    const texts = pendingChunks.map(
      ({ baseChunk }) =>
        `Judul: ${baseChunk.documentTitle}\nNomor: ${baseChunk.documentNumber}\nBagian: ${
          baseChunk.sectionOrArticle ?? "-"
        }\n\n${baseChunk.content}`
    );

    const vectors = await createDocumentEmbeddingsBatch(
      texts,
      (done, total) => {
        if (done % 5 === 0 || done === total) {
          console.log(`  Embedding progress: ${done}/${total} chunks`);
        }
      }
    );

    embeddedChunks = pendingChunks.map(({ baseChunk }, idx) => ({
      ...baseChunk,
      embedding: vectors[idx],
    }));
  }

  const documents: KnowledgeDocumentRecord[] = results.map(({ info }) => {
    const meta = manifestMap.get(info.documentId)!;
    return {
      id: meta.id,
      title: meta.title,
      category: meta.category,
      accessMode: meta.accessMode,
      documentNumber: meta.documentNumber,
      version: meta.version,
      effectiveDate: meta.effectiveDate,
      status: meta.status,
      workUnit: meta.workUnit,
      format: meta.format,
      description: meta.description,
      updatedAt: meta.updatedAt,
      processedAt: info.processedAt,
      chunkCount: info.chunkCount,
      estimatedTokens: info.estimatedTokens,
      contentHash: info.contentHash,
      warnings: info.warnings,
      processingState: info.processingState,
    };
  });

  const publishedDocuments = documents.filter(
    (d) => d.status === "Published"
  ).length;
  const indexedDocuments = results.filter(
    (r) => r.info.processingState === "success"
  ).length;
  const skippedUnpublished = results.filter(
    (r) => r.info.processingState === "skipped_unpublished"
  ).length;
  const needsOcrDocuments = results.filter(
    (r) => r.info.processingState === "needs_ocr"
  ).length;
  const failedDocuments = results.filter(
    (r) => r.info.processingState === "failed"
  ).length;

  const indexPayload: KnowledgeBaseIndex = {
    schemaVersion: validation.manifest.schemaVersion,
    generatedAt: new Date().toISOString(),
    stats: {
      totalManifestDocuments,
      publishedDocuments,
      indexedDocuments,
      skippedUnpublished,
      needsOcrDocuments,
      failedDocuments,
      totalChunks: embeddedChunks.length,
      embeddingModel,
      embeddingDimensions,
      targetChunkTokens: APP_CONFIG.chunking.targetTokens,
      chunkOverlapTokens: APP_CONFIG.chunking.overlapTokens,
      buildDurationMs: Date.now() - startTime,
      publicOnlyBuild: publicOnly,
    },
    documents,
    processingReport: results.map((r) => r.info),
    chunks: embeddedChunks,
  };

  if (dryRun) {
    console.log("\n[DRY RUN] Ringkasan build:");
    console.log(
      JSON.stringify(
        {
          ...indexPayload.stats,
          simulatedChunks: pendingChunks.length,
        },
        null,
        2
      )
    );
    return;
  }

  await fs.mkdir(path.dirname(APP_CONFIG.generatedIndexPath), {
    recursive: true,
  });
  await fs.writeFile(
    APP_CONFIG.generatedIndexPath,
    JSON.stringify(indexPayload, null, 2),
    "utf8"
  );

  console.log(
    `\nBerhasil menulis indeks ke ${path.relative(
      process.cwd(),
      APP_CONFIG.generatedIndexPath
    )}`
  );
  console.log(
    `Ringkasan: indexed=${indexedDocuments}, skipped=${skippedUnpublished}, needsOcr=${needsOcrDocuments}, failed=${failedDocuments}, chunks=${embeddedChunks.length}`
  );

  if (failedDocuments > 0) {
    console.error("\nDokumen yang gagal diproses:");
    for (const r of results) {
      if (r.info.processingState === "failed") {
        console.error(`  - ${r.info.documentId}: ${r.info.error}`);
      }
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Build Knowledge Base gagal:", err);
  process.exit(1);
});
