import { NextResponse } from "next/server";
import {
  canAccessKnowledgeDashboard,
  canViewDocumentRecord,
  resolveRole,
} from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();
  const role = resolveRole(session);

  if (!canAccessKnowledgeDashboard(role)) {
    return NextResponse.json(
      {
        error:
          "Autentikasi diperlukan untuk mengakses inventaris Knowledge Base.",
      },
      { status: 401 }
    );
  }

  const index = loadKnowledgeIndex();
  const visibleDocuments = index.documents.filter((doc) =>
    canViewDocumentRecord(role, doc)
  );

  return NextResponse.json({
    generatedAt: index.generatedAt,
    stats: index.stats,
    documents: visibleDocuments,
    role,
  });
}
