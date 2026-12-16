import { NextResponse } from "next/server";
import { getSessionCookieOptions } from "@/lib/security/auth";

export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json({ authenticated: false });
  const opts = getSessionCookieOptions(0);
  response.cookies.set(opts.name, "", opts);
  return response;
}
