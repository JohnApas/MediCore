import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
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

type RequireAuthOptions = {
  /** Patient accounts may only reach routes that opt in (currently `/auth/me`). */
  allowPatient?: boolean;
};

export function requireAuth(options: RequireAuthOptions = {}): MiddlewareHandler<AuthBindings> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    const env = c.get("env");
    const db = c.get("db");
    const userId = await resolveSessionUserId(db, token, env.SESSION_SECRET);
    if (!userId) {
      throw new ApiError(401, "Authentication required", "unauthenticated");
    }
    if (!options.allowPatient) {
      const rows = await db
        .select({ accountType: schema.users.accountType })
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);
      if (rows[0]?.accountType === "patient") {
        throw new ApiError(403, "Patient accounts cannot access clinic workflows", "patient_forbidden");
      }
    }
    c.set("userId", userId);
    await next();
  };
}
