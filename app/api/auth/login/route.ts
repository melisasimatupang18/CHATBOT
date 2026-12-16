import { NextResponse } from "next/server";
import { getRateLimitConfig } from "@/lib/config";
import {
  authenticateCredentials,
  createSessionToken,
  getSessionCookieOptions,
} from "@/lib/security/auth";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { loginRequestSchema } from "@/lib/security/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const { loginMax, loginWindowMs } = getRateLimitConfig();
  const limit = checkRateLimit({
    key: `login:${ip}`,
    maxRequests: loginMax,
    windowMs: loginWindowMs,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Terlalu banyak percobaan login. Silakan coba kembali beberapa saat lagi.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = loginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Input login tidak valid.",
      },
      { status: 400 }
    );
  }

  const user = authenticateCredentials(
    parsed.data.username,
    parsed.data.password
  );
  if (!user) {
    return NextResponse.json(
      { error: "Username atau password tidak sesuai." },
      { status: 401 }
    );
  }

  try {
    const token = createSessionToken(user);
    const response = NextResponse.json({
      authenticated: true,
      user: {
        username: user.username,
        role: user.role,
        displayName: user.displayName,
      },
    });
    response.cookies.set(getSessionCookieOptions().name, token, {
      ...getSessionCookieOptions(),
    });
    return response;
  } catch {
    return NextResponse.json(
      {
        error:
          "Konfigurasi autentikasi server belum lengkap (AUTH_SECRET tidak valid).",
      },
      { status: 500 }
    );
  }
}
