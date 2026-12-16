import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import type { KnowledgeBaseIndex } from "@/types";
import { APP_CONFIG, getGeminiConfig } from "@/lib/config";
import { loadAndValidateManifest } from "@/lib/knowledge/manifest";

async function main() {
  console.log("=== BAPPEDALITBANG KB VALIDATION ===");

  const result = await loadAndValidateManifest();

  if (result.warnings.length > 0) {
    console.log("\nPeringatan:");
    for (const w of result.warnings) {
      console.log(`  [WARN] ${w}`);
    }
  }

  if (!result.valid || !result.manifest) {
    console.error("\nValidasi manifest GAGAL:");
    for (const err of result.errors) {
      console.error(`  [ERR] ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `\nManifest valid: ${result.manifest.documents.length} dokumen terdaftar.`
  );

  // Validasi generated index apabila sudah ada
  const indexPath = APP_CONFIG.generatedIndexPath;
  try {
    await fs.access(indexPath);
    const raw = await fs.readFile(indexPath, "utf8");
    const index = JSON.parse(raw) as KnowledgeBaseIndex;
    const { embeddingDimensions } = getGeminiConfig();

    const indexErrors: string[] = [];
    if (!Array.isArray(index.chunks) || !Array.isArray(index.documents)) {
      indexErrors.push("Struktur kb-index.json tidak memiliki chunks/documents array.");
    } else {
      for (const chunk of index.chunks) {
        if (chunk.status !== "Published") {
          indexErrors.push(
            `Chunk ${chunk.chunkId} memiliki status non-Published (${chunk.status}).`
          );
        }
        if (
          !Array.isArray(chunk.embedding) ||
          chunk.embedding.length !== embeddingDimensions
        ) {
          indexErrors.push(
            `Chunk ${chunk.chunkId} memiliki dimensi embedding ${
              chunk.embedding?.length ?? 0
            }, seharusnya ${embeddingDimensions}.`
          );
          break;
        }
      }
    }

    if (indexErrors.length > 0) {
      console.error("\nValidasi kb-index.json GAGAL:");
      for (const err of indexErrors) {
        console.error(`  [ERR] ${err}`);
      }
      process.exit(1);
    }

    console.log(
      `Generated index (${path.relative(process.cwd(), indexPath)}) valid: ${
        index.chunks.length
      } chunks dari ${index.stats.indexedDocuments} dokumen terindeks.`
    );
  } catch {
    console.log(
      `Catatan: ${path.relative(
        process.cwd(),
        indexPath
      )} belum dibuat. Jalankan "npm run kb:build" dengan GEMINI_API_KEY aktif untuk membangun indeks embedding.`
    );
  }

  console.log("\nValidasi Knowledge Base selesai dengan sukses.");
}

main().catch((err) => {
  console.error("Error tidak terduga saat validasi:", err);
  process.exit(1);
});
