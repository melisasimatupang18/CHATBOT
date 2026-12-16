import path from "path";

export const APP_CONFIG = {
  appName: "BAPPEDALITBANG ASSISTANT",
  organization:
    "Badan Perencanaan Pembangunan, Penelitian, dan Pengembangan Daerah",
  knowledgeBaseDir: path.join(process.cwd(), "knowledge-base"),
  manifestPath: path.join(process.cwd(), "knowledge-base", "manifest.json"),
  generatedIndexPath: path.join(
    process.cwd(),
    "src",
    "generated",
    "kb-index.json"
  ),
  chunking: {
    targetTokens: 700,
    overlapTokens: 100,
    minChunkTokens: 40,
  },
  retrieval: {
    maxChunks: 5,
    minSimilarityScore: 0.35,
  },
  chat: {
    maxMessageLength: 2000,
    maxHistoryMessages: 8,
    maxHistoryMessageLength: 1500,
  },
} as const;

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const chatModel =
    process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-2.5-flash";
  const embeddingModel =
    process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
  const parsedDim = Number.parseInt(
    process.env.GEMINI_EMBEDDING_DIMENSIONS || "768",
    10
  );
  const embeddingDimensions =
    Number.isFinite(parsedDim) && parsedDim > 0 ? parsedDim : 768;

  return {
    apiKey,
    chatModel,
    embeddingModel,
    embeddingDimensions,
  };
}

export function isPublicOnlyDeployment(): boolean {
  return process.env.KB_PUBLIC_ONLY?.trim().toLowerCase() === "true";
}

export function getRateLimitConfig() {
  const chatMax = Number.parseInt(
    process.env.RATE_LIMIT_CHAT_MAX || "20",
    10
  );
  const chatWindowMs = Number.parseInt(
    process.env.RATE_LIMIT_CHAT_WINDOW_MS || "60000",
    10
  );
  const loginMax = Number.parseInt(
    process.env.RATE_LIMIT_LOGIN_MAX || "10",
    10
  );
  const loginWindowMs = Number.parseInt(
    process.env.RATE_LIMIT_LOGIN_WINDOW_MS || "60000",
    10
  );

  return {
    chatMax: Number.isFinite(chatMax) && chatMax > 0 ? chatMax : 20,
    chatWindowMs:
      Number.isFinite(chatWindowMs) && chatWindowMs > 0 ? chatWindowMs : 60000,
    loginMax: Number.isFinite(loginMax) && loginMax > 0 ? loginMax : 10,
    loginWindowMs:
      Number.isFinite(loginWindowMs) && loginWindowMs > 0
        ? loginWindowMs
        : 60000,
  };
}
