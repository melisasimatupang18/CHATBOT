import { NextResponse } from "next/server";
import {
  canViewProcessingStatus,
  resolveRole,
} from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();
  const role = resolveRole(session);

  if (!session) {
    return NextResponse.json(
      { error: "Autentikasi administrator diperlukan." },
      { status: 401 }
    );
  }

  if (!canViewProcessingStatus(role)) {
    return NextResponse.json(
      { error: "Hanya Administrator yang dapat mengakses status pemrosesan." },
      { status: 403 }
    );
  }

  const index = loadKnowledgeIndex();

  return NextResponse.json({
    generatedAt: index.generatedAt,
    stats: index.stats,
    processingReport: index.processingReport,
  });
}
