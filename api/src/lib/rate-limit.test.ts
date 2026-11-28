import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "./errors.js";
import { assertWithinRateLimit, resetRateLimits } from "./rate-limit.js";

test("rate limit allows requests inside the window then blocks", () => {
  resetRateLimits();
  assertWithinRateLimit("login:test", 2, 60_000);
  assertWithinRateLimit("login:test", 2, 60_000);
  assert.throws(
    () => assertWithinRateLimit("login:test", 2, 60_000),
    (error: unknown) => error instanceof ApiError && error.status === 429 && error.code === "rate_limited",
  );
});
