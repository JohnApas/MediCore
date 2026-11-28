import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Env } from "../env.js";
import * as schema from "../db/schema.js";
import { ApiError } from "../lib/errors.js";
import { SESSION_COOKIE, resolveSessionUserId } from "../lib/session.js";

export type AuthBindings = {
  Variables: {
    userId: string;
    db: PostgresJsDatabase<typeof schema>;
    env: Env;
  };
};

export function requireAuth(): MiddlewareHandler<AuthBindings> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    const env = c.get("env");
    const db = c.get("db");
    const userId = await resolveSessionUserId(db, token, env.SESSION_SECRET);
    if (!userId) {
      throw new ApiError(401, "Authentication required", "unauthenticated");
    }
    c.set("userId", userId);
    await next();
  };
}