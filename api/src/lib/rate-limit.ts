import { ApiError } from "./errors.js";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function resetRateLimits() {
  buckets.clear();
}

/** Fixed-window counter. Throws 429 when `limit` is exceeded inside `windowMs`. */
export function assertWithinRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  existing.count += 1;
  if (existing.count > limit) {
    throw new ApiError(429, "Too many attempts. Try again later.", "rate_limited");
  }
}
