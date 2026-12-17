import { getGeminiConfig } from "@/lib/config";
import { getGeminiClient, mapGeminiError } from "@/lib/gemini/client";
import { formatSafeErrorLog } from "@/lib/security/validation";

export type EmbeddingTaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function executeEmbedContentWithRetry(params: {
  text: string;
  taskType: EmbeddingTaskType;
  maxAttempts: number;
  getDelayMs: (err: unknown, attempt: number, isQuotaOrRate: boolean) => number;
}): Promise<number[]> {
  const client = getGeminiClient();
  const { embeddingModel, embeddingDimensions } = getGeminiConfig();

  let lastErr: unknown;

  for (let attempt = 1; attempt <= params.maxAttempts; attempt++) {
    try {
      const response = await client.models.embedContent({
        model: embeddingModel,
        contents: params.text,
        config: {
          outputDimensionality: embeddingDimensions,
          taskType: params.taskType,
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
      const isQuotaOrRate =
        msg.includes("429") ||
        msg.includes("quota") ||
        msg.includes("rate") ||
        msg.includes("resource_exhausted");
      const retryable =
        isQuotaOrRate || msg.includes("timeout") || msg.includes("503");

      if (retryable && attempt < params.maxAttempts) {
        const delayMs = params.getDelayMs(err, attempt, isQuotaOrRate);
        if (isQuotaOrRate && delayMs >= 5000) {
          console.warn(
            `[EmbeddingService] Rate/quota limit (attempt ${attempt}/${params.maxAttempts}), retrying in ${Math.round(delayMs / 1000)}s...`
          );
        }
        await sleep(delayMs);
        continue;
      }
      break;
    }
  }

  console.error("[EmbeddingService] embedContent error:", formatSafeErrorLog(lastErr));
  throw mapGeminiError(lastErr);
}

/**
 * Menghasilkan vektor embedding menggunakan model `gemini-embedding-001`
 * dengan `outputDimensionality: 768`.
 */
export async function createEmbedding(
  text: string,
  taskType: EmbeddingTaskType = "RETRIEVAL_QUERY"
): Promise<number[]> {
  return executeEmbedContentWithRetry({
    text,
    taskType,
    maxAttempts: 3,
    getDelayMs: (_err, attempt) => 800 * attempt,
  });
}

function parseRetryDelayMs(err: unknown): number | null {
  const raw = formatSafeErrorLog(err);
  const retryMatch = raw.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
  if (retryMatch) {
    return Math.ceil(Number.parseFloat(retryMatch[1]) * 1000) + 2000;
  }
  const pleaseMatch = raw.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (pleaseMatch) {
    return Math.ceil(Number.parseFloat(pleaseMatch[1]) * 1000) + 2000;
  }
  return null;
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
    const vector = await executeEmbedContentWithRetry({
      text: texts[i],
      taskType: "RETRIEVAL_DOCUMENT",
      maxAttempts: 8,
      getDelayMs: (err, attempt, isQuotaOrRate) =>
        isQuotaOrRate
          ? Math.max(parseRetryDelayMs(err) ?? 25000, 20000)
          : 1500 * attempt,
    });
    vectors.push(vector);
    onProgress?.(i + 1, texts.length);
  }
  return vectors;
}
