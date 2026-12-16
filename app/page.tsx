import { isPublicOnlyDeployment } from "@/lib/config";
import { resolveRole } from "@/lib/knowledge/access-control";
import { getServerSession } from "@/lib/security/auth";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession();
  const role = resolveRole(session);

  return (
    <ChatWorkspace
      initialSession={{
        authenticated: Boolean(session),
        username: session?.username,
        role,
        displayName: session?.displayName,
        publicOnlyDeployment: isPublicOnlyDeployment(),
      }}
    />
  );
}
