export type AccessMode = "INTERNAL" | "PUBLIC";

export type DocumentStatus = "Published" | "Draft" | "Archived";

export type DocumentFormat = "md" | "txt" | "pdf" | "docx" | "xlsx";

export type UserRole = "admin" | "asn" | "public";

export type InternalCategory =
  | "sop"
  | "regulasi"
  | "administrasi"
  | "template";

export type PublicCategory = "pelayanan" | "regulasi" | "faq";

export type DocumentCategory = InternalCategory | PublicCategory;

export interface DocumentManifestEntry {
  id: string;
  title: string;
  category: DocumentCategory;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string; // YYYY-MM-DD
  status: DocumentStatus;
  workUnit: string;
  filePath: string; // relative to knowledge-base/
  format: DocumentFormat;
  ocrSidecarPath?: string; // optional path to offline OCR text sidecar for scanned PDFs
  description?: string;
  updatedAt: string; // ISO 8601
}

export interface KnowledgeManifest {
  schemaVersion: string;
  organization: string;
  updatedAt: string;
  documents: DocumentManifestEntry[];
}

export interface ParsedSection {
  pageNumber?: number;
  sectionOrArticle?: string;
  content: string;
}

export interface DocumentProcessingInfo {
  documentId: string;
  title: string;
  accessMode: AccessMode;
  status: DocumentStatus;
  version: string;
  format: DocumentFormat;
  filePath: string;
  processingState: "success" | "skipped_unpublished" | "needs_ocr" | "failed";
  chunkCount: number;
  characterCount: number;
  estimatedTokens: number;
  pageCount?: number;
  ocrUsed: boolean;
  warnings: string[];
  error?: string;
  processedAt: string;
  contentHash?: string;
}

export interface KnowledgeChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  category: DocumentCategory;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  workUnit: string;
  chunkIndex: number;
  pageNumber?: number;
  sectionOrArticle?: string;
  tokenCount: number;
  content: string;
  embedding: number[];
}

export interface KnowledgeDocumentRecord {
  id: string;
  title: string;
  category: DocumentCategory;
  accessMode: AccessMode;
  documentNumber: string;
  version: string;
  effectiveDate: string;
  status: DocumentStatus;
  workUnit: string;
  format: DocumentFormat;
  description?: string;
  updatedAt: string;
  processedAt: string;
  chunkCount: number;
  estimatedTokens: number;
  contentHash?: string;
  warnings: string[];
  processingState: DocumentProcessingInfo["processingState"];
}

export interface KnowledgeBaseBuildStats {
  totalManifestDocuments: number;
  publishedDocuments: number;
  indexedDocuments: number;
  skippedUnpublished: number;
  needsOcrDocuments: number;
  failedDocuments: number;
  totalChunks: number;
  embeddingModel: string;
  embeddingDimensions: number;
  targetChunkTokens: number;
  chunkOverlapTokens: number;
  buildDurationMs: number;
  publicOnlyBuild: boolean;
}

export interface KnowledgeBaseIndex {
  schemaVersion: string;
  generatedAt: string;
  stats: KnowledgeBaseBuildStats;
  documents: KnowledgeDocumentRecord[];
  processingReport: DocumentProcessingInfo[];
  chunks: KnowledgeChunk[];
}

export interface SourceReference {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  documentNumber: string;
  category: DocumentCategory;
  accessMode: AccessMode;
  version: string;
  effectiveDate: string;
  workUnit: string;
  pageNumber?: number;
  sectionOrArticle?: string;
  similarity: number;
  excerpt: string;
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequestPayload {
  message: string;
  mode: AccessMode;
  history?: ChatHistoryMessage[];
}

export interface ChatResponsePayload {
  answer: string;
  mode: AccessMode;
  sources: SourceReference[];
  model: string;
  foundRelevantSources: boolean;
  timestamp: string;
}

export interface AuthSession {
  username: string;
  role: UserRole;
  displayName: string;
  issuedAt: number;
  expiresAt: number;
}
