import "server-only";

/**
 * Token-bucket rate limiting.
 *
 * Backed by an in-process map, which is correct for a single instance. Behind
 * multiple replicas this must move to Redis or Durable Objects — the interface
 * is deliberately narrow so that swap is a one-file change.
 */

interface Bucket {
  tokens: number;
  lastRefill: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds until the bucket has at least one token again. */
  retryAfter: number;
  limit: number;
}

const buckets = new Map<string, Bucket>();

/** Evict idle buckets so the map cannot grow without bound. */
const IDLE_EVICTION_MS = 10 * 60 * 1000;
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < IDLE_EVICTION_MS) return;
  lastSweep = now;

  for (const [key, bucket] of buckets) {
    if (now - bucket.lastRefill > IDLE_EVICTION_MS) buckets.delete(key);
  }
}

/**
 * Consumes one token from a named bucket.
 *
 * @param key - Bucket identity, e.g. `challenge:1.2.3.4`.
 * @param limit - Bucket capacity.
 * @param windowSeconds - Seconds for the bucket to refill from empty to full.
 * @returns Whether the call is allowed, and how much budget remains.
 */
export function consume(key: string, limit: number, windowSeconds: number): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const refillRate = limit / (windowSeconds * 1000);
  const bucket = buckets.get(key) ?? { tokens: limit, lastRefill: now };

  const refilled = Math.min(limit, bucket.tokens + (now - bucket.lastRefill) * refillRate);
  bucket.lastRefill = now;

  if (refilled < 1) {
    bucket.tokens = refilled;
    buckets.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfter: Math.ceil((1 - refilled) / refillRate / 1000),
      limit,
    };
  }

  bucket.tokens = refilled - 1;
  buckets.set(key, bucket);

  return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfter: 0, limit };
}

/**
 * Derives a stable client identity from request headers.
 *
 * Proxy headers are attacker-controlled, so this is a rate-limit key only — it
 * is never used for authorisation.
 *
 * @param request - The incoming request.
 * @returns A client identifier.
 */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return ip;
}
