/**
 * In-memory per-key token-bucket rate limiter for the API routes.
 *
 * LƯU Ý: state lives in this process's memory. That is fine for a single long-running Node server
 * (`next start`), but on serverless / multi-instance deployments every instance has its own buckets
 * (and they vanish on cold start), so the effective limit is per instance. For those deployments
 * swap this for a shared store (Redis/Upstash, Vercel KV, a WAF rule…) behind the same interface.
 */

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until one token is available again (0 when ok). */
  retryAfterSec: number;
}

export interface RateLimiter {
  take(key: string): RateLimitResult;
  /** Number of tracked keys (for tests/metrics). */
  size(): number;
}

export interface RateLimiterOptions {
  /** Burst size (bucket capacity). */
  capacity: number;
  /** Refill rate, tokens per minute. */
  perMinute: number;
  /** Max tracked keys before idle buckets are pruned (default 10 000). */
  maxKeys?: number;
  /** Clock (ms), injectable for tests. */
  now?: () => number;
}

interface Bucket {
  tokens: number;
  at: number;
}

export function createRateLimiter(opts: RateLimiterOptions): RateLimiter {
  const { capacity, perMinute, maxKeys = 10_000, now = Date.now } = opts;
  const perMs = perMinute / 60_000;
  const buckets = new Map<string, Bucket>();

  const refill = (b: Bucket, t: number) => {
    b.tokens = Math.min(capacity, b.tokens + (t - b.at) * perMs);
    b.at = t;
  };

  function prune(t: number) {
    for (const [k, b] of buckets) {
      refill(b, t);
      if (b.tokens >= capacity) buckets.delete(k); // full bucket ≡ untracked key
    }
    // Still too many (all active): drop the oldest-inserted to keep memory bounded.
    for (const k of buckets.keys()) {
      if (buckets.size <= maxKeys) break;
      buckets.delete(k);
    }
  }

  return {
    take(key) {
      const t = now();
      let b = buckets.get(key);
      if (!b) {
        if (buckets.size >= maxKeys) prune(t);
        b = { tokens: capacity, at: t };
        buckets.set(key, b);
      } else {
        refill(b, t);
      }
      if (b.tokens >= 1) {
        b.tokens -= 1;
        return { ok: true, retryAfterSec: 0 };
      }
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((1 - b.tokens) / perMs / 1000)) };
    },
    size: () => buckets.size,
  };
}

/**
 * Client IP for rate limiting: first hop of `x-forwarded-for`, else `x-real-ip`, else "unknown".
 * These headers are only trustworthy behind a proxy that overwrites them (Vercel, nginx…); when
 * the app is exposed directly a client can spoof them — use the platform's verified IP there.
 *
 * `TRUSTED_CLIENT_IP_HEADER` (e.g. `CF-Connecting-IP` behind Cloudflare, which appends to — not
 * overwrites — `x-forwarded-for`): when set, ONLY that header is used; the others are ignored.
 */
export function clientIp(req: Request): string {
  const trusted = process.env.TRUSTED_CLIENT_IP_HEADER?.trim();
  if (trusted) return req.headers.get(trusted)?.trim() || "unknown";
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (xff) return xff;
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** 429 JSON with Retry-After. */
export function tooManyRequests(retryAfterSec: number): Response {
  return Response.json(
    { error: "rate_limited", retryAfterSec },
    { status: 429, headers: { "Retry-After": String(retryAfterSec), "Cache-Control": "no-store" } },
  );
}
