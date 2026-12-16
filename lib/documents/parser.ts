import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { DocumentFormat, ParsedSection } from "@/types";

export interface DocumentParseResult {
  sections: ParsedSection[];
  rawText: string;
  cleanedText: string;
  pageCount?: number;
  ocrUsed: boolean;
  needsOcr: boolean;
  warnings: string[];
  contentHash: string;
}

const MIN_PDF_CHARS_PER_PAGE = 40;

/**
 * Membersihkan teks hasil ekstraksi tanpa menghilangkan struktur penting
 * seperti heading, nomor pasal, dan penanda halaman.
 */
export function cleanExtractedText(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Memecah teks yang memiliki penanda halaman `[HALAMAN N]` atau `--- Page N ---`
 * dan mempertahankan header/Bab/Pasal terakhir sebagai konteks struktural.
 */
export function extractStructuredSections(text: string): ParsedSection[] {
  const cleaned = cleanExtractedText(text);
  if (!cleaned) {
    return [];
  }

  const lines = cleaned.split("\n");
  const sections: ParsedSection[] = [];

  let currentPage: number | undefined;
  let currentHeading: string | undefined;
  let currentArticle: string | undefined;
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (!body) {
      buffer = [];
      return;
    }
    const sectionLabel = [currentHeading, currentArticle]
      .filter(Boolean)
      .join(" — ");
    sections.push({
      pageNumber: currentPage,
      sectionOrArticle: sectionLabel || undefined,
      content: body,
    });
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();

    const pageMatch = trimmed.match(
      /^\[(?:HALAMAN|PAGE)\s+(\d+)\]$/i
    );
    if (pageMatch) {
      flush();
      currentPage = Number.parseInt(pageMatch[1], 10);
      continue;
    }

    const mdHeadingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (mdHeadingMatch) {
      flush();
      const level = mdHeadingMatch[1].length;
      const headingText = mdHeadingMatch[2].trim();
      if (level <= 2) {
        currentHeading = headingText;
        currentArticle = undefined;
      } else {
        currentArticle = headingText;
      }
      buffer.push(trimmed);
      continue;
    }

    const legalSectionMatch = trimmed.match(
      /^(BAB\s+[IVXLCDM\d]+(?:\s*[—\-:]\s*.+)?|Bagian\s+\d+(?:\s*[—\-:]\s*.+)?|Pasal\s+\d+(?:\s*[:\-].*)?)$/i
    );
    if (legalSectionMatch) {
      flush();
      const label = legalSectionMatch[1].trim();
      if (/^(BAB|Bagian)/i.test(label)) {
        currentHeading = label;
        currentArticle = undefined;
      } else {
        currentArticle = label;
      }
      buffer.push(trimmed);
      continue;
    }

    buffer.push(line);
  }

  flush();

  if (sections.length === 0) {
    return [{ content: cleaned }];
  }

  return sections;
}

async function parsePdfFile(
  absolutePath: string,
  ocrSidecarAbsolutePath?: string
): Promise<{
  text: string;
  pageCount: number;
  ocrUsed: boolean;
  needsOcr: boolean;
  warnings: string[];
}> {
  const warnings: string[] = [];
  const fileBuffer = await fs.readFile(absolutePath);

  // Import dynamic agar kompatibel dengan runtime CLI & Next.js server
  const pdfParseModule = await import("pdf-parse");
  type PdfParseFn = typeof pdfParseModule.default;
  const pdfParse: PdfParseFn =
    typeof (pdfParseModule as unknown as { default?: PdfParseFn }).default ===
    "function"
      ? (pdfParseModule as unknown as { default: PdfParseFn }).default
      : (pdfParseModule as unknown as PdfParseFn);

  const pageTexts: string[] = [];
  const parsed = await pdfParse(fileBuffer, {
    pagerender: async (pageData: {
      pageIndex: number;
      getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
    }) => {
      const content = await pageData.getTextContent();
      const strings = content.items
        .map((item) => item.str || "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const pageNum = pageData.pageIndex + 1;
      const block = `[HALAMAN ${pageNum}]\n${strings}`;
      pageTexts.push(block);
      return block;
    },
  });

  const combinedText =
    pageTexts.length > 0 ? pageTexts.join("\n\n") : parsed.text || "";
  const pageCount = parsed.numpages || Math.max(pageTexts.length, 1);
  const plainCharCount = combinedText
    .replace(/\[HALAMAN\s+\d+\]/gi, "")
    .replace(/\s+/g, "").length;

  const isLikelyScanned =
    plainCharCount < pageCount * MIN_PDF_CHARS_PER_PAGE;

  if (isLikelyScanned) {
    if (ocrSidecarAbsolutePath) {
      try {
        const ocrText = await fs.readFile(ocrSidecarAbsolutePath, "utf8");
        if (cleanExtractedText(ocrText).length > 0) {
          warnings.push(
            "PDF terdeteksi hasil scan; menggunakan teks OCR offline dari file sidecar."
          );
          return {
            text: ocrText,
            pageCount,
            ocrUsed: true,
            needsOcr: false,
            warnings,
          };
        }
      } catch {
        warnings.push(
          `File OCR sidecar tidak ditemukan pada path: ${ocrSidecarAbsolutePath}`
        );
      }
    }

    warnings.push(
      `PDF terdeteksi sebagai dokumen hasil scan (${plainCharCount} karakter pada ${pageCount} halaman). Jalankan OCR offline dan simpan hasilnya pada ocrSidecarPath.`
    );
    return {
      text: combinedText,
      pageCount,
      ocrUsed: false,
      needsOcr: true,
      warnings,
    };
  }

  return {
    text: combinedText,
    pageCount,
    ocrUsed: false,
    needsOcr: false,
    warnings,
  };
}

async function parseDocxFile(absolutePath: string): Promise<{
  text: string;
  warnings: string[];
}> {
  const mammothModule = await import("mammoth");
  const mammoth =
    (mammothModule as unknown as { default?: typeof mammothModule }).default ??
    mammothModule;
  const buffer = await fs.readFile(absolutePath);
  const result = await mammoth.extractRawText({ buffer });
  const warnings = result.messages
    .filter((m) => m.type === "warning")
    .map((m) => `DOCX warning: ${m.message}`);

  return {
    text: result.value || "",
    warnings,
  };
}

async function parseXlsxFile(absolutePath: string): Promise<{
  text: string;
  warnings: string[];
}> {
  const excelModule = await import("exceljs");
  const ExcelJS =
    (excelModule as unknown as { default?: typeof excelModule }).default ??
    excelModule;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(absolutePath);

  const warnings: string[] = [];
  const sheetOutputs: string[] = [];

  workbook.eachSheet((worksheet) => {
    const rows: string[] = [];
    rows.push(`## Sheet: ${worksheet.name}`);

    let headers: string[] = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const rawValues = Array.isArray(row.values) ? row.values.slice(1) : [];
      const cells = rawValues.map((cell) => {
        if (cell === null || cell === undefined) return "";
        if (typeof cell === "object" && "text" in cell) {
          return String((cell as { text: unknown }).text ?? "").trim();
        }
        if (typeof cell === "object" && "result" in cell) {
          return String((cell as { result: unknown }).result ?? "").trim();
        }
        return String(cell).trim();
      });

      if (cells.every((c) => c === "")) return;

      if (rowNumber === 1 || headers.length === 0) {
        headers = cells;
        rows.push(`| ${cells.join(" | ")} |`);
        rows.push(`| ${cells.map(() => "---").join(" | ")} |`);
      } else {
        const padded = headers.map((_, idx) => cells[idx] || "");
        rows.push(`| ${padded.join(" | ")} |`);
      }
    });

    if (rows.length > 1) {
      sheetOutputs.push(rows.join("\n"));
    } else {
      warnings.push(`Sheet "${worksheet.name}" kosong dan dilewati.`);
    }
  });

  return {
    text: sheetOutputs.join("\n\n"),
    warnings,
  };
}

/**
 * Mengekstrak dan membersihkan isi dokumen dari format MD, TXT, PDF, DOCX, atau XLSX.
 */
export async function parseDocumentFile(options: {
  absolutePath: string;
  format: DocumentFormat;
  ocrSidecarAbsolutePath?: string;
}): Promise<DocumentParseResult> {
  const { absolutePath, format, ocrSidecarAbsolutePath } = options;
  const resolved = path.resolve(absolutePath);

  const fileBytes = await fs.readFile(resolved);
  const contentHash = crypto
    .createHash("sha256")
    .update(fileBytes)
    .digest("hex");

  let rawText = "";
  let pageCount: number | undefined;
  let ocrUsed = false;
  let needsOcr = false;
  let warnings: string[] = [];

  switch (format) {
    case "md":
    case "txt": {
      rawText = fileBytes.toString("utf8");
      break;
    }
    case "pdf": {
      const pdfRes = await parsePdfFile(resolved, ocrSidecarAbsolutePath);
      rawText = pdfRes.text;
      pageCount = pdfRes.pageCount;
      ocrUsed = pdfRes.ocrUsed;
      needsOcr = pdfRes.needsOcr;
      warnings = pdfRes.warnings;
      break;
    }
    case "docx": {
      const docxRes = await parseDocxFile(resolved);
      rawText = docxRes.text;
      warnings = docxRes.warnings;
      break;
    }
    case "xlsx": {
      const xlsxRes = await parseXlsxFile(resolved);
      rawText = xlsxRes.text;
      warnings = xlsxRes.warnings;
      break;
    }
    default: {
      throw new Error(`Format dokumen tidak didukung: ${String(format)}`);
    }
  }

  const cleanedText = cleanExtractedText(rawText);
  const sections = needsOcr ? [] : extractStructuredSections(cleanedText);

  return {
    sections,
    rawText,
    cleanedText,
    pageCount,
    ocrUsed,
    needsOcr,
    warnings,
    contentHash,
  };
}
