import fs from "fs/promises";
import path from "path";
import type { DocumentManifestEntry, KnowledgeManifest } from "@/types";
import { APP_CONFIG } from "@/lib/config";
import { knowledgeManifestSchema } from "@/lib/security/validation";

const INTERNAL_CATEGORIES = new Set([
  "sop",
  "regulasi",
  "administrasi",
  "template",
]);
const PUBLIC_CATEGORIES = new Set(["pelayanan", "regulasi", "faq"]);

export interface ManifestValidationResult {
  valid: boolean;
  manifest?: KnowledgeManifest;
  errors: string[];
  warnings: string[];
}

export async function loadAndValidateManifest(
  manifestPath = APP_CONFIG.manifestPath,
  knowledgeBaseDir = APP_CONFIG.knowledgeBaseDir
): Promise<ManifestValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  let rawJson: string;
  try {
    rawJson = await fs.readFile(manifestPath, "utf8");
  } catch (err) {
    return {
      valid: false,
      errors: [
        `Gagal membaca manifest.json pada ${manifestPath}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      ],
      warnings,
    };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      errors: [
        `Format JSON manifest.json tidak valid: ${
          err instanceof Error ? err.message : String(err)
        }`,
      ],
      warnings,
    };
  }

  const schemaResult = knowledgeManifestSchema.safeParse(parsedRaw);
  if (!schemaResult.success) {
    for (const issue of schemaResult.error.issues) {
      errors.push(`Schema manifest [${issue.path.join(".")}]: ${issue.message}`);
    }
    return { valid: false, errors, warnings };
  }

  const manifest: KnowledgeManifest = schemaResult.data;
  const seenIds = new Set<string>();

  for (const doc of manifest.documents) {
    if (seenIds.has(doc.id)) {
      errors.push(`Duplikasi Document ID ditemukan: "${doc.id}"`);
    }
    seenIds.add(doc.id);

    // Validasi kesesuaian folder dan accessMode
    const normalizedPath = doc.filePath.replace(/\\/g, "/");
    if (
      doc.accessMode === "INTERNAL" &&
      !normalizedPath.startsWith("internal/")
    ) {
      errors.push(
        `Dokumen "${doc.id}" bertipe INTERNAL tetapi filePath ("${doc.filePath}") tidak berada di folder internal/.`
      );
    }
    if (doc.accessMode === "PUBLIC" && !normalizedPath.startsWith("public/")) {
      errors.push(
        `Dokumen "${doc.id}" bertipe PUBLIC tetapi filePath ("${doc.filePath}") tidak berada di folder public/.`
      );
    }

    // Validasi kategori vs accessMode
    if (
      doc.accessMode === "INTERNAL" &&
      !INTERNAL_CATEGORIES.has(doc.category)
    ) {
      errors.push(
        `Kategori "${doc.category}" pada "${doc.id}" tidak valid untuk mode INTERNAL.`
      );
    }
    if (doc.accessMode === "PUBLIC" && !PUBLIC_CATEGORIES.has(doc.category)) {
      errors.push(
        `Kategori "${doc.category}" pada "${doc.id}" tidak valid untuk mode PUBLIC.`
      );
    }

    // Validasi ekstensi file vs format
    const ext = path.extname(doc.filePath).replace(/^\./, "").toLowerCase();
    if (ext !== doc.format) {
      errors.push(
        `Ekstensi file "${doc.filePath}" (.${ext}) tidak cocok dengan format "${doc.format}" pada "${doc.id}".`
      );
    }

    // Cek keberadaan file sumber (prevent path traversal)
    const resolvedDocPath = path.resolve(knowledgeBaseDir, doc.filePath);
    const resolvedKbRoot = path.resolve(knowledgeBaseDir);
    if (
      !resolvedDocPath.startsWith(resolvedKbRoot + path.sep) &&
      resolvedDocPath !== resolvedKbRoot
    ) {
      errors.push(`Path dokumen "${doc.id}" keluar dari direktori knowledge-base.`);
      continue;
    }

    try {
      await fs.access(resolvedDocPath);
    } catch {
      errors.push(
        `File sumber tidak ditemukan untuk dokumen "${doc.id}": ${doc.filePath}`
      );
    }

    if (doc.ocrSidecarPath) {
      const resolvedOcr = path.resolve(knowledgeBaseDir, doc.ocrSidecarPath);
      if (!resolvedOcr.startsWith(resolvedKbRoot + path.sep)) {
        errors.push(`ocrSidecarPath pada "${doc.id}" tidak valid.`);
      } else {
        try {
          await fs.access(resolvedOcr);
        } catch {
          warnings.push(
            `File OCR sidecar belum tersedia untuk "${doc.id}": ${doc.ocrSidecarPath}`
          );
        }
      }
    }

    if (doc.status !== "Published") {
      warnings.push(
        `Dokumen "${doc.id}" (${doc.title}) berstatus "${doc.status}" dan tidak akan diindeks ke RAG.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    manifest,
    errors,
    warnings,
  };
}

export function resolveDocumentPaths(
  doc: DocumentManifestEntry,
  knowledgeBaseDir = APP_CONFIG.knowledgeBaseDir
) {
  return {
    absolutePath: path.resolve(knowledgeBaseDir, doc.filePath),
    ocrSidecarAbsolutePath: doc.ocrSidecarPath
      ? path.resolve(knowledgeBaseDir, doc.ocrSidecarPath)
      : undefined,
  };
}
