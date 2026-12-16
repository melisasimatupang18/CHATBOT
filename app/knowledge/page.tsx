import { redirect } from "next/navigation";
import { isPublicOnlyDeployment } from "@/lib/config";
import {
  canAccessKnowledgeDashboard,
  canViewDocumentRecord,
  resolveRole,
} from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { getServerSession } from "@/lib/security/auth";
import { KnowledgeDashboardClient } from "@/components/KnowledgeDashboardClient";

export const dynamic = "force-dynamic";

export default async function KnowledgeDashboardPage() {
  const session = await getServerSession();
  const role = resolveRole(session);

  if (!session || !canAccessKnowledgeDashboard(role)) {
    redirect("/login");
  }

  const index = loadKnowledgeIndex();
  const visibleDocuments = index.documents.filter((doc) =>
    canViewDocumentRecord(role, doc)
  );

  return (
    <KnowledgeDashboardClient
      session={{
        authenticated: true,
        username: session.username,
        role,
        displayName: session.displayName,
        publicOnlyDeployment: isPublicOnlyDeployment(),
      }}
      generatedAt={index.generatedAt}
      stats={index.stats}
      documents={visibleDocuments}
    />
  );
}
