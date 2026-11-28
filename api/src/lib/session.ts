import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";
import { generateToken, hashToken } from "./tokens.js";

const SESSION_COOKIE = "medicore_session";
const SESSION_DAYS = 14;

export { SESSION_COOKIE };

export async function createSession(
  db: PostgresJsDatabase<typeof schema>,
  userId: string,
  sessionSecret: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const tokenHash = hashToken(token, sessionSecret);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(schema.sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function deleteSession(
  db: PostgresJsDatabase<typeof schema>,
  token: string,
  sessionSecret: string,
) {
  const tokenHash = hashToken(token, sessionSecret);
  await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, tokenHash));
}

export async function resolveSessionUserId(
  db: PostgresJsDatabase<typeof schema>,
  token: string | undefined,
  sessionSecret: string,
): Promise<string | null> {
  if (!token) return null;
  const tokenHash = hashToken(token, sessionSecret);
  const rows = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.tokenHash, tokenHash))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.expiresAt < new Date()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.id, row.id));
    return null;
  }
  return row.userId;
}