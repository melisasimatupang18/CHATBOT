import { NextResponse } from "next/server";
import {
  canAccessKnowledgeDashboard,
  canViewDocumentRecord,
  resolveRole,
} from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  const role = resolveRole(session);

  if (!canAccessKnowledgeDashboard(role)) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk melihat detail dokumen." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  const index = loadKnowledgeIndex();

  const doc = index.documents.find((d) => d.id === decodedId);
  if (!doc) {
    return NextResponse.json(
      { error: "Dokumen tidak ditemukan." },
      { status: 404 }
    );
  }

  if (!canViewDocumentRecord(role, doc)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengakses dokumen ini." },
      { status: 403 }
    );
  }

  const chunks = index.chunks
    .filter((c) => c.documentId === doc.id)
    .map((c) => ({
      chunkId: c.chunkId,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      sectionOrArticle: c.sectionOrArticle,
      tokenCount: c.tokenCount,
      content: c.content,
    }));

  const processing =
    role === "admin"
      ? index.processingReport.find((r) => r.documentId === doc.id) ?? null
      : null;

  return NextResponse.json({
    document: doc,
    chunks,
    processing,
  });
}
