import type {
  DocumentManifestEntry,
  KnowledgeChunk,
  ParsedSection,
} from "@/types";
import { APP_CONFIG } from "@/lib/config";

export interface ChunkingOptions {
  targetTokens?: number;
  overlapTokens?: number;
}

/**
 * Estimasi jumlah token yang akurat untuk teks Bahasa Indonesia & Inggris (~4 karakter/token,
 * dikalibrasi dengan jumlah kata).
 */
export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const charEstimate = Math.ceil(trimmed.length / 4);
  const wordCount = trimmed.split(/\s+/).length;
  const wordEstimate = Math.ceil(wordCount * 1.35);
  return Math.max(1, Math.round((charEstimate + wordEstimate) / 2));
}

function splitLongParagraph(
  paragraph: string,
  maxTokens: number
): string[] {
  if (estimateTokenCount(paragraph) <= maxTokens) {
    return [paragraph];
  }

  // Pecah berdasarkan kalimat terlebih dahulu agar tidak memotong kalimat di tengah
  const sentences = paragraph
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"([])/)
    .filter((s) => s.trim().length > 0);

  if (sentences.length <= 1) {
    // Fallback berbasis kata apabila satu paragraf panjang tanpa tanda titik
    const words = paragraph.split(/\s+/);
    const pieces: string[] = [];
    let current: string[] = [];
    for (const word of words) {
      const candidate = [...current, word].join(" ");
      if (
        current.length > 0 &&
        estimateTokenCount(candidate) > maxTokens
      ) {
        pieces.push(current.join(" "));
        current = [word];
      } else {
        current.push(word);
      }
    }
    if (current.length > 0) {
      pieces.push(current.join(" "));
    }
    return pieces;
  }

  const pieces: string[] = [];
  let current: string[] = [];
  for (const sentence of sentences) {
    const candidate = [...current, sentence].join(" ");
    if (current.length > 0 && estimateTokenCount(candidate) > maxTokens) {
      pieces.push(current.join(" "));
      current = [sentence];
    } else {
      current.push(sentence);
    }
  }
  if (current.length > 0) {
    pieces.push(current.join(" "));
  }
  return pieces;
}

function buildOverlapTail(text: string, overlapTokens: number): string {
  if (overlapTokens <= 0) return "";
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return "";

  const selected: string[] = [];
  for (let i = words.length - 1; i >= 0; i--) {
    selected.unshift(words[i]);
    if (estimateTokenCount(selected.join(" ")) >= overlapTokens) {
      break;
    }
  }
  return selected.join(" ").trim();
}

/**
 * Memecah section terstruktur menjadi chunks ~700 token dengan overlap ~100 token,
 * sambil mempertahankan nomor halaman dan bagian/pasal.
 */
export function chunkDocumentSections(
  doc: DocumentManifestEntry,
  sections: ParsedSection[],
  options?: ChunkingOptions
): Omit<KnowledgeChunk, "embedding">[] {
  const targetTokens =
    options?.targetTokens ?? APP_CONFIG.chunking.targetTokens;
  const overlapTokens =
    options?.overlapTokens ?? APP_CONFIG.chunking.overlapTokens;

  const chunks: Omit<KnowledgeChunk, "embedding">[] = [];
  let chunkIndex = 0;

  let activeContent = "";
  let activePage: number | undefined;
  let activeSection: string | undefined;

  const pushChunk = (content: string, page?: number, section?: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    chunks.push({
      chunkId: `${doc.id}::chunk-${String(chunkIndex + 1).padStart(3, "0")}`,
      documentId: doc.id,
      documentTitle: doc.title,
      category: doc.category,
      accessMode: doc.accessMode,
      documentNumber: doc.documentNumber,
      version: doc.version,
      effectiveDate: doc.effectiveDate,
      status: doc.status,
      workUnit: doc.workUnit,
      chunkIndex,
      pageNumber: page,
      sectionOrArticle: section,
      tokenCount: estimateTokenCount(trimmed),
      content: trimmed,
    });
    chunkIndex += 1;
  };

  for (const section of sections) {
    const paragraphs = section.content
      .split(/\n{2,}/)
      .flatMap((p) => splitLongParagraph(p.trim(), targetTokens))
      .filter(Boolean);

    for (const para of paragraphs) {
      const candidate = activeContent ? `${activeContent}\n\n${para}` : para;
      const candidateTokens = estimateTokenCount(candidate);

      if (activeContent && candidateTokens > targetTokens) {
        pushChunk(activeContent, activePage, activeSection);

        const overlap = buildOverlapTail(activeContent, overlapTokens);
        activeContent = overlap ? `${overlap}\n\n${para}` : para;
        activePage = section.pageNumber ?? activePage;
        activeSection = section.sectionOrArticle ?? activeSection;
      } else {
        activeContent = candidate;
        if (activePage === undefined) {
          activePage = section.pageNumber;
        }
        if (!activeSection) {
          activeSection = section.sectionOrArticle;
        } else if (
          section.sectionOrArticle &&
          !activeSection.includes(section.sectionOrArticle)
        ) {
          activeSection = `${activeSection}; ${section.sectionOrArticle}`;
        }
      }
    }
  }

  if (activeContent.trim()) {
    pushChunk(activeContent, activePage, activeSection);
  }

  return chunks;
}
