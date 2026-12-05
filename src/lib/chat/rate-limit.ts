export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSeconds: number };

/**
 * Sliding-window limiter: at most `limit` hits per `windowMs` for each key.
 *
 * In memory, so it is BEST EFFORT: on serverless hosting every instance has
 * its own counters and they reset when an instance is recycled. That is
 * enough to stop a runaway script or a casual abuser; it is not a security
 * boundary. For a hard limit, back it with a shared store (e.g. Redis).
 */
export function createRateLimiter({
  limit,
  windowMs,
  now = Date.now,
  maxKeys = 5000,
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
  maxKeys?: number;
}) {
  const hits = new Map<string, number[]>();

  function sweep(t: number) {
    for (const [key, times] of hits) {
      if (times.length === 0 || t - times[times.length - 1] >= windowMs) {
        hits.delete(key);
      }
    }
    // Still too many distinct keys (many active clients): drop the oldest.
    while (hits.size > maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
  }

  return {
    check(key: string): RateLimitResult {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        const wait = Math.ceil((recent[0] + windowMs - t) / 1000);
        return { ok: false, retryAfterSeconds: Math.max(1, wait) };
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > maxKeys) sweep(t);
      return { ok: true };
    },
  };
}

/**
 * Best guess at the caller's address. Behind a proxy (Vercel) the platform
 * sets `x-forwarded-for`; the first entry is the client. Without it, all
 * callers share the key "unknown", which only makes the limit stricter.
 */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
