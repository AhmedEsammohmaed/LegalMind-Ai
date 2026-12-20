type RateBucket = { count: number; resetAt: number };

type GlobalWithRateLimit = typeof globalThis & {
  legalMindRateBuckets?: Map<string, RateBucket>;
};

const globalStore = globalThis as GlobalWithRateLimit;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  backend: "upstash-redis" | "memory";
};

function memoryCheck(key: string, limit: number, windowSeconds: number): RateLimitResult {
  const buckets = globalStore.legalMindRateBuckets ??= new Map<string, RateBucket>();
  const now = Date.now();
  if (buckets.size > 4_000) {
    for (const [entry, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(entry);
    }
  }
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowSeconds * 1000;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt, backend: "memory" };
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt, backend: "memory" };
  }
  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - existing.count), resetAt: existing.resetAt, backend: "memory" };
}

/**
 * Shared sliding-window/fixed-window rate limiter.
 * Uses Upstash Redis REST when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 * are configured, otherwise falls back to process-local memory.
 */
export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (redisUrl && redisToken) {
    try {
      const response = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `lm:rl:${key}`],
          ["EXPIRE", `lm:rl:${key}`, String(windowSeconds), "NX"],
        ]),
        signal: AbortSignal.timeout(4_000),
      });
      if (response.ok) {
        const result = (await response.json()) as Array<{ result?: number }>;
        const count = Number(result?.[0]?.result ?? 1);
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          resetAt: Date.now() + windowSeconds * 1000,
          backend: "upstash-redis",
        };
      }
    } catch {
      // Fall back to in-memory limiter if Redis is temporarily unreachable
    }
  }
  return memoryCheck(key, limit, windowSeconds);
}

export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "local";
}
