import { NextResponse } from "next/server";
import { isPublicOnlyDeployment } from "@/lib/config";
import { getServerSession } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      role: "public",
      publicOnlyDeployment: isPublicOnlyDeployment(),
    });
  }

  return NextResponse.json({
    authenticated: true,
    username: session.username,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    publicOnlyDeployment: isPublicOnlyDeployment(),
  });
}
