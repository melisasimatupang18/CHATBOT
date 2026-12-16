import crypto from "crypto";
import { cookies } from "next/headers";
import type { AuthSession, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "bappedalitbang_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 jam

function sha256Buffer(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = sha256Buffer(a);
  const bufB = sha256Buffer(b);
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET wajib dikonfigurasi di environment variable pada mode produksi."
    );
  }
  return "dev-only-bappedalitbang-secret-do-not-use-in-prod";
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(session: Omit<AuthSession, "issuedAt" | "expiresAt">): string {
  const now = Math.floor(Date.now() / 1000);
  const fullSession: AuthSession = {
    ...session,
    issuedAt: now,
    expiresAt: now + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(fullSession), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): AuthSession | null {
  if (!token || !token.includes(".")) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    return null;
  }

  let expectedSig: string;
  try {
    expectedSig = signPayload(encoded);
  } catch {
    return null;
  }

  const bufProvided = Buffer.from(providedSig, "utf8");
  const bufExpected = Buffer.from(expectedSig, "utf8");
  if (
    bufProvided.length !== bufExpected.length ||
    !crypto.timingSafeEqual(bufProvided, bufExpected)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AuthSession;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.expiresAt || parsed.expiresAt <= now) {
      return null;
    }
    if (parsed.role !== "admin" && parsed.role !== "asn") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function authenticateCredentials(
  username: string,
  password: string
): { username: string; role: UserRole; displayName: string } | null {
  const isProd = process.env.NODE_ENV === "production";

  const adminUser = process.env.ADMIN_USERNAME?.trim() || (isProd ? "" : "admin");
  const adminPass = process.env.ADMIN_PASSWORD?.trim() || (isProd ? "" : "BappedaAdmin#2026");

  const asnUser = process.env.ASN_USERNAME?.trim() || (isProd ? "" : "asn");
  const asnPass = process.env.ASN_PASSWORD?.trim() || (isProd ? "" : "BappedaASN#2026");

  if (
    adminUser &&
    adminPass &&
    constantTimeEquals(username, adminUser) &&
    constantTimeEquals(password, adminPass)
  ) {
    return {
      username: adminUser,
      role: "admin",
      displayName: "Administrator Knowledge Base",
    };
  }

  if (
    asnUser &&
    asnPass &&
    constantTimeEquals(username, asnUser) &&
    constantTimeEquals(password, asnPass)
  ) {
    return {
      username: asnUser,
      role: "asn",
      displayName: "ASN BAPPEDALITBANG",
    };
  }

  return null;
}

export async function getServerSession(): Promise<AuthSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

export function getSessionCookieOptions(maxAgeSeconds = SESSION_TTL_SECONDS) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
