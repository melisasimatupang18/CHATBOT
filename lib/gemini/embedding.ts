import { getGeminiConfig } from "@/lib/config";
import { getGeminiClient, mapGeminiError } from "@/lib/gemini/client";
import { formatSafeErrorLog } from "@/lib/security/validation";

export type EmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Menghasilkan vektor embedding menggunakan model `gemini-embedding-001`
 * dengan `outputDimensionality: 768`.
 */
export async function createEmbedding(
  text: string,
  taskType: EmbeddingTaskType = "RETRIEVAL_QUERY"
): Promise<number[]> {
  const client = getGeminiClient();
  const { embeddingModel, embeddingDimensions } = getGeminiConfig();

  const maxAttempts = 3;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await client.models.embedContent({
        model: embeddingModel,
        contents: text,
        config: {
          outputDimensionality: embeddingDimensions,
          taskType,
        },
      });

      const values = response.embeddings?.[0]?.values;
      if (!values || values.length === 0) {
        throw new Error("Respons embedding Gemini kosong.");
      }
      return values;
    } catch (err) {
      lastErr = err;
      const msg = formatSafeErrorLog(err).toLowerCase();
      const retryable =
        msg.includes("429") ||
        msg.includes("quota") ||
        msg.includes("rate") ||
        msg.includes("timeout") ||
        msg.includes("503");

      if (retryable && attempt < maxAttempts) {
        await sleep(800 * attempt);
        continue;
      }
      break;
    }
  }

  console.error("[EmbeddingService] embedContent error:", formatSafeErrorLog(lastErr));
  throw mapGeminiError(lastErr);
}

/**
 * Membuat embedding secara berurutan/terkendali untuk daftar chunk saat proses build lokal.
 */
export async function createDocumentEmbeddingsBatch(
  texts: string[],
  onProgress?: (completed: number, total: number) => void
): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i++) {
    const vector = await createEmbedding(texts[i], "RETRIEVAL_DOCUMENT");
    vectors.push(vector);
    onProgress?.(i + 1, texts.length);
  }
  return vectors;
}
