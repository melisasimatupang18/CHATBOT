import { z } from "zod";
import { APP_CONFIG } from "@/lib/config";

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1)
    .max(APP_CONFIG.chat.maxHistoryMessageLength),
});

export const chatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Pertanyaan minimal 2 karakter.")
    .max(
      APP_CONFIG.chat.maxMessageLength,
      `Pertanyaan maksimal ${APP_CONFIG.chat.maxMessageLength} karakter.`
    ),
  mode: z.enum(["PUBLIC", "INTERNAL"]),
  history: z
    .array(chatMessageSchema)
    .max(APP_CONFIG.chat.maxHistoryMessages)
    .optional()
    .default([]),
});

export const loginRequestSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi.").max(80),
  password: z.string().min(1, "Password wajib diisi.").max(128),
});

export const manifestDocumentSchema = z.object({
  id: z.string().trim().min(2).max(80),
  title: z.string().trim().min(3).max(300),
  category: z.enum([
    "sop",
    "regulasi",
    "administrasi",
    "template",
    "pelayanan",
    "faq",
  ]),
  accessMode: z.enum(["INTERNAL", "PUBLIC"]),
  documentNumber: z.string().trim().min(1).max(120),
  version: z.string().trim().min(1).max(30),
  effectiveDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format effectiveDate harus YYYY-MM-DD"),
  status: z.enum(["Published", "Draft", "Archived"]),
  workUnit: z.string().trim().min(2).max(200),
  filePath: z.string().trim().min(3).max(300),
  format: z.enum(["md", "txt", "pdf", "docx", "xlsx"]),
  ocrSidecarPath: z.string().trim().optional(),
  description: z.string().trim().max(500).optional(),
  updatedAt: z.string().trim().min(10),
});

export const knowledgeManifestSchema = z.object({
  schemaVersion: z.string().trim().min(1),
  organization: z.string().trim().min(1),
  updatedAt: z.string().trim().min(10),
  documents: z.array(manifestDocumentSchema).min(1),
});

/**
 * Menghilangkan tag delimiter yang berpotensi memanipulasi struktur prompt
 * saat menyisipkan isi dokumen atau input pengguna.
 */
export function sanitizePromptDelimiters(text: string): string {
  return text
    .replace(/<\/?retrieved_document[^>]*>/gi, "[TAG_DIHAPUS]")
    .replace(/<\/?system_instruction[^>]*>/gi, "[TAG_DIHAPUS]");
}

/**
 * Memastikan log server tidak pernah mencetak API key, token, atau isi sensitif.
 */
export function formatSafeErrorLog(err: unknown): string {
  const message =
    err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown error";
  return message
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]");
}
