import type {
  AccessMode,
  AuthSession,
  KnowledgeChunk,
  KnowledgeDocumentRecord,
  UserRole,
} from "@/types";
import { isPublicOnlyDeployment } from "@/lib/config";

export function resolveRole(session: AuthSession | null): UserRole {
  return session?.role ?? "public";
}

export function canAccessChatMode(
  role: UserRole,
  requestedMode: AccessMode
): boolean {
  if (isPublicOnlyDeployment() && requestedMode === "INTERNAL") {
    return false;
  }
  if (requestedMode === "PUBLIC") {
    return true;
  }
  return role === "admin" || role === "asn";
}

export function canAccessKnowledgeDashboard(role: UserRole): boolean {
  return role === "admin" || role === "asn";
}

export function canViewProcessingStatus(role: UserRole): boolean {
  return role === "admin";
}

export function canViewDocumentRecord(
  role: UserRole,
  doc: Pick<KnowledgeDocumentRecord, "accessMode" | "status">
): boolean {
  if (isPublicOnlyDeployment() && doc.accessMode === "INTERNAL") {
    return false;
  }
  if (role === "admin") {
    return true;
  }
  if (role === "asn") {
    return doc.accessMode === "PUBLIC" || doc.status === "Published";
  }
  return false;
}

/**
 * Filter ketat pada level server sebelum vector search maupun sebelum mengirim konteks ke LLM.
 * Dokumen INTERNAL tidak pernah diizinkan untuk mode PUBLIC.
 * Hanya dokumen berstatus Published yang dapat digunakan oleh RAG engine.
 */
export function filterEligibleChunks(
  chunks: KnowledgeChunk[],
  requestedMode: AccessMode,
  role: UserRole
): KnowledgeChunk[] {
  if (!canAccessChatMode(role, requestedMode)) {
    return [];
  }

  return chunks.filter((chunk) => {
    if (chunk.status !== "Published") {
      return false;
    }

    if (requestedMode === "PUBLIC") {
      return chunk.accessMode === "PUBLIC";
    }

    // Mode INTERNAL hanya dapat diakses oleh admin/asn dan tidak pada deployment public-only
    if (isPublicOnlyDeployment()) {
      return false;
    }

    return chunk.accessMode === "INTERNAL" || chunk.accessMode === "PUBLIC";
  });
}
