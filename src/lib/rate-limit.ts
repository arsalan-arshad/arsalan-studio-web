type Bucket = number[];

const buckets = new Map<string, Bucket>();

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

/** Sliding-window limiter. Process-local — fine for a single Railway instance. */
export function takeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  const cutoff = now - windowMs;
  const prior = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);
  if (prior.length >= limit) {
    const retryAfterMs = prior[0]! + windowMs - now;
    buckets.set(key, prior);
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }
  prior.push(now);
  buckets.set(key, prior);
  return { ok: true, remaining: Math.max(0, limit - prior.length) };
}

export function resetRateLimitForTests() {
  buckets.clear();
}

export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}
