interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Sliding-window rate limiter berbasis memori per instance server.
 * Catatan: Pada serverless Vercel multi-instance, rate limiter ini bersifat best-effort per warm instance.
 */
export function checkRateLimit(options: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): RateLimitResult {
  const { key, maxRequests, windowMs } = options;
  const now = Date.now();
  const windowStart = now - windowMs;

  const entry = store.get(key) ?? { timestamps: [] };
  const valid = entry.timestamps.filter((ts) => ts > windowStart);

  if (valid.length >= maxRequests) {
    const oldest = valid[0];
    const retryAfterMs = Math.max(1000, oldest + windowMs - now);
    store.set(key, { timestamps: valid });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  valid.push(now);
  store.set(key, { timestamps: valid });

  // Pembersihan berkala agar memori tidak tumbuh tanpa batas
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.timestamps.every((ts) => ts <= windowStart)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - valid.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "local";
}
