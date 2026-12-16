import { NextResponse } from "next/server";
import { ChatAccessError, runChatTurn } from "@/lib/chat/engine";
import { getRateLimitConfig } from "@/lib/config";
import { GeminiServiceError } from "@/lib/gemini/client";
import { resolveRole } from "@/lib/knowledge/access-control";
import { getServerSession } from "@/lib/security/auth";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import {
  chatRequestSchema,
  formatSafeErrorLog,
} from "@/lib/security/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const { chatMax, chatWindowMs } = getRateLimitConfig();
  const limit = checkRateLimit({
    key: `chat:${ip}`,
    maxRequests: chatMax,
    windowMs: chatWindowMs,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      {
        error:
          "Batas permintaan chat tercapai. Silakan tunggu beberapa detik sebelum mengirim pertanyaan berikutnya.",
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
      { error: "Format body JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Input pertanyaan atau parameter percakapan tidak valid.",
      },
      { status: 400 }
    );
  }

  const session = await getServerSession();
  const role = resolveRole(session);

  try {
    const result = await runChatTurn({
      message: parsed.data.message,
      mode: parsed.data.mode,
      role,
      history: parsed.data.history,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ChatAccessError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }

    if (err instanceof GeminiServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }

    console.error("[API /chat] unexpected error:", formatSafeErrorLog(err));
    return NextResponse.json(
      { error: "Terjadi kesalahan internal saat memproses permintaan." },
      { status: 500 }
    );
  }
}
