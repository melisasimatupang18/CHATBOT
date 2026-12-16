import { NextResponse } from "next/server";
import { APP_CONFIG, isPublicOnlyDeployment } from "@/lib/config";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";

export const runtime = "nodejs";

export async function GET() {
  const index = loadKnowledgeIndex();

  return NextResponse.json({
    status: "ok",
    appName: APP_CONFIG.appName,
    publicOnlyDeployment: isPublicOnlyDeployment(),
    indexGeneratedAt: index.generatedAt,
    indexedDocuments: index.stats.indexedDocuments,
    totalChunks: index.chunks.length,
    embeddingModel: index.stats.embeddingModel,
    embeddingDimensions: index.stats.embeddingDimensions,
  });
}
