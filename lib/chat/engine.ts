import type {
  AccessMode,
  ChatHistoryMessage,
  ChatResponsePayload,
  UserRole,
} from "@/types";
import { APP_CONFIG, getGeminiConfig } from "@/lib/config";
import { generateGroundedAnswer } from "@/lib/gemini/client";
import { createEmbedding } from "@/lib/gemini/embedding";
import { canAccessChatMode } from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { retrieveRelevantChunks } from "@/lib/knowledge/retrieval";
import {
  buildGroundedUserPrompt,
  buildSystemInstruction,
} from "@/lib/chat/system-prompt";

export class ChatAccessError extends Error {
  readonly statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = "ChatAccessError";
    this.statusCode = statusCode;
  }
}

export async function runChatTurn(options: {
  message: string;
  mode: AccessMode;
  role: UserRole;
  history?: ChatHistoryMessage[];
}): Promise<ChatResponsePayload> {
  const { message, mode, role, history = [] } = options;

  // 1. Validasi hak akses mode di server
  if (!canAccessChatMode(role, mode)) {
    throw new ChatAccessError(
      "Akses ditolak: Mode INTERNAL hanya tersedia untuk ASN atau Administrator yang terautentikasi.",
      403
    );
  }

  // 2. Pastikan indeks pengetahuan tersedia
  const index = loadKnowledgeIndex();
  const { chatModel } = getGeminiConfig();

  if (index.chunks.length === 0) {
    return {
      answer:
        "Basis pengetahuan belum tersedia atau belum memiliki dokumen Published yang terindeks. Silakan hubungi administrator untuk menjalankan proses build Knowledge Base.",
      mode,
      sources: [],
      model: chatModel,
      foundRelevantSources: false,
      timestamp: new Date().toISOString(),
    };
  }

  // 3. Hasilkan embedding pertanyaan (RETRIEVAL_QUERY)
  const queryEmbedding = await createEmbedding(message, "RETRIEVAL_QUERY");

  // 4. Cari maksimal 5 chunk paling relevan dengan filter akses & status Published
  const { matches, references } = retrieveRelevantChunks({
    queryEmbedding,
    mode,
    role,
    topK: APP_CONFIG.retrieval.maxChunks,
    minScore: APP_CONFIG.retrieval.minSimilarityScore,
    chunksOverride: index.chunks,
  });

  // 5. Jika tidak ada dokumen relevan yang ditemukan, kembalikan respons aman tanpa mengarang
  if (matches.length === 0) {
    const modeNote =
      mode === "PUBLIC"
        ? "pada dokumen layanan publik resmi BAPPEDALITBANG"
        : "pada basis pengetahuan resmi BAPPEDALITBANG yang berstatus Published";

    return {
      answer: `**Fakta Dokumen:**\nInformasi mengenai pertanyaan Anda belum ditemukan ${modeNote}.\n\n**Catatan Asisten:**\nPastikan kata kunci pertanyaan Anda sesuai dengan layanan, SOP, atau regulasi BAPPEDALITBANG, atau hubungi loket layanan / PPID Pembantu melalui email ppid@bappedalitbang.go.id untuk informasi lebih lanjut.`,
      mode,
      sources: [],
      model: chatModel,
      foundRelevantSources: false,
      timestamp: new Date().toISOString(),
    };
  }

  // 6. Kirim konteks terkurasi ke Gemini Engine
  const systemInstruction = buildSystemInstruction(mode);
  const userPrompt = buildGroundedUserPrompt(message, matches);
  const trimmedHistory = history.slice(-APP_CONFIG.chat.maxHistoryMessages);

  const generated = await generateGroundedAnswer({
    systemInstruction,
    userPrompt,
    history: trimmedHistory,
  });

  return {
    answer: generated.text,
    mode,
    sources: references,
    model: generated.model,
    foundRelevantSources: true,
    timestamp: new Date().toISOString(),
  };
}
