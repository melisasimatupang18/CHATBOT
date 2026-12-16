import { GoogleGenAI } from "@google/genai";
import { getGeminiConfig } from "@/lib/config";
import { formatSafeErrorLog } from "@/lib/security/validation";

export class GeminiServiceError extends Error {
  readonly code:
    | "MISSING_API_KEY"
    | "RATE_LIMITED"
    | "AUTH_ERROR"
    | "MODEL_ERROR"
    | "NETWORK_ERROR";
  readonly statusCode: number;

  constructor(
    message: string,
    code: GeminiServiceError["code"],
    statusCode: number
  ) {
    super(message);
    this.name = "GeminiServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = "";

export function getGeminiClient(): GoogleGenAI {
  const { apiKey } = getGeminiConfig();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new GeminiServiceError(
      "GEMINI_API_KEY belum dikonfigurasi pada server.",
      "MISSING_API_KEY",
      503
    );
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }

  return cachedClient;
}

export function mapGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }

  const safeMsg = formatSafeErrorLog(err);
  const lower = safeMsg.toLowerCase();

  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate")) {
    return new GeminiServiceError(
      "Layanan AI sedang mencapai batas kuota sementara. Silakan coba kembali beberapa saat lagi.",
      "RATE_LIMITED",
      429
    );
  }

  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("api key") ||
    lower.includes("permission")
  ) {
    return new GeminiServiceError(
      "Autentikasi layanan Gemini API gagal di sisi server. Hubungi administrator.",
      "AUTH_ERROR",
      502
    );
  }

  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("enotfound") ||
    lower.includes("timeout")
  ) {
    return new GeminiServiceError(
      "Koneksi ke layanan Gemini API mengalami gangguan jaringan sementara.",
      "NETWORK_ERROR",
      504
    );
  }

  return new GeminiServiceError(
    "Terjadi kesalahan saat memproses jawaban AI di server.",
    "MODEL_ERROR",
    502
  );
}

export async function generateGroundedAnswer(options: {
  systemInstruction: string;
  userPrompt: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{ text: string; model: string }> {
  const client = getGeminiClient();
  const { chatModel } = getGeminiConfig();

  const contents = [
    ...(options.history ?? []).map((item) => ({
      role: item.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: item.content }],
    })),
    {
      role: "user" as const,
      parts: [{ text: options.userPrompt }],
    },
  ];

  try {
    const response = await client.models.generateContent({
      model: chatModel,
      contents,
      config: {
        systemInstruction: options.systemInstruction,
        temperature: 0.15,
        topP: 0.9,
        maxOutputTokens: 1500,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiServiceError(
        "Model Gemini tidak menghasilkan teks jawaban.",
        "MODEL_ERROR",
        502
      );
    }

    return { text, model: chatModel };
  } catch (err) {
    console.error("[GeminiEngine] generateContent error:", formatSafeErrorLog(err));
    throw mapGeminiError(err);
  }
}
