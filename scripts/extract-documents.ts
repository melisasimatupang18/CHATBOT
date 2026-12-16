import "dotenv/config";
import type { DocumentProcessingInfo, ParsedSection } from "@/types";
import { APP_CONFIG } from "@/lib/config";
import {
  chunkDocumentSections,
  estimateTokenCount,
} from "@/lib/documents/chunker";
import { parseDocumentFile } from "@/lib/documents/parser";
import {
  loadAndValidateManifest,
  resolveDocumentPaths,
} from "@/lib/knowledge/manifest";

export interface ExtractedDocumentBundle {
  info: DocumentProcessingInfo;
  sections: ParsedSection[];
  chunks: ReturnType<typeof chunkDocumentSections>;
}

export async function extractAllDocuments(options?: {
  publicOnly?: boolean;
  includeUnpublished?: boolean;
}): Promise<{
  results: ExtractedDocumentBundle[];
  totalManifestDocuments: number;
}> {
  const validation = await loadAndValidateManifest();
  if (!validation.valid || !validation.manifest) {
    throw new Error(
      `Manifest tidak valid:\n${validation.errors.join("\n")}`
    );
  }

  const docs = validation.manifest.documents.filter((doc) => {
    if (options?.publicOnly && doc.accessMode === "INTERNAL") {
      return false;
    }
    return true;
  });

  const results: ExtractedDocumentBundle[] = [];

  for (const doc of docs) {
    const now = new Date().toISOString();

    if (doc.status !== "Published" && !options?.includeUnpublished) {
      results.push({
        info: {
          documentId: doc.id,
          title: doc.title,
          accessMode: doc.accessMode,
          status: doc.status,
          version: doc.version,
          format: doc.format,
          filePath: doc.filePath,
          processingState: "skipped_unpublished",
          chunkCount: 0,
          characterCount: 0,
          estimatedTokens: 0,
          ocrUsed: false,
          warnings: [
            `Dilewati dari indeks RAG karena status dokumen adalah "${doc.status}".`,
          ],
          processedAt: now,
        },
        sections: [],
        chunks: [],
      });
      continue;
    }

    const { absolutePath, ocrSidecarAbsolutePath } = resolveDocumentPaths(doc);

    try {
      const parsed = await parseDocumentFile({
        absolutePath,
        format: doc.format,
        ocrSidecarAbsolutePath,
      });

      if (parsed.needsOcr) {
        results.push({
          info: {
            documentId: doc.id,
            title: doc.title,
            accessMode: doc.accessMode,
            status: doc.status,
            version: doc.version,
            format: doc.format,
            filePath: doc.filePath,
            processingState: "needs_ocr",
            chunkCount: 0,
            characterCount: parsed.cleanedText.length,
            estimatedTokens: estimateTokenCount(parsed.cleanedText),
            pageCount: parsed.pageCount,
            ocrUsed: false,
            warnings: parsed.warnings,
            processedAt: now,
            contentHash: parsed.contentHash,
          },
          sections: [],
          chunks: [],
        });
        continue;
      }

      const chunks = chunkDocumentSections(doc, parsed.sections, {
        targetTokens: APP_CONFIG.chunking.targetTokens,
        overlapTokens: APP_CONFIG.chunking.overlapTokens,
      });

      results.push({
        info: {
          documentId: doc.id,
          title: doc.title,
          accessMode: doc.accessMode,
          status: doc.status,
          version: doc.version,
          format: doc.format,
          filePath: doc.filePath,
          processingState: "success",
          chunkCount: chunks.length,
          characterCount: parsed.cleanedText.length,
          estimatedTokens: estimateTokenCount(parsed.cleanedText),
          pageCount: parsed.pageCount,
          ocrUsed: parsed.ocrUsed,
          warnings: parsed.warnings,
          processedAt: now,
          contentHash: parsed.contentHash,
        },
        sections: parsed.sections,
        chunks,
      });
    } catch (err) {
      results.push({
        info: {
          documentId: doc.id,
          title: doc.title,
          accessMode: doc.accessMode,
          status: doc.status,
          version: doc.version,
          format: doc.format,
          filePath: doc.filePath,
          processingState: "failed",
          chunkCount: 0,
          characterCount: 0,
          estimatedTokens: 0,
          ocrUsed: false,
          warnings: [],
          error: err instanceof Error ? err.message : String(err),
          processedAt: now,
        },
        sections: [],
        chunks: [],
      });
    }
  }

  return {
    results,
    totalManifestDocuments: docs.length,
  };
}

// Jalankan sebagai CLI bila dipanggil langsung
const isCliEntry = process.argv[1]?.endsWith("extract-documents.ts");
if (isCliEntry) {
  extractAllDocuments()
    .then(({ results, totalManifestDocuments }) => {
      console.log(`=== EKSTRAKSI DOKUMEN (${totalManifestDocuments} dokumen) ===`);
      for (const item of results) {
        const { info } = item;
        console.log(
          `- [${info.processingState}] ${info.documentId} | ${info.accessMode} | ${info.status} | chunks=${info.chunkCount} | tokens≈${info.estimatedTokens}`
        );
        for (const w of info.warnings) {
          console.log(`    WARN: ${w}`);
        }
        if (info.error) {
          console.error(`    ERR: ${info.error}`);
        }
      }
    })
    .catch((err) => {
      console.error("Ekstraksi gagal:", err);
      process.exit(1);
    });
}
