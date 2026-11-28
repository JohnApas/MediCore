import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";

type AuditDb = Pick<PostgresJsDatabase<typeof schema>, "insert">;

type AuditInput = {
  actorUserId?: string | null;
  practiceId?: string | null;
  patientId?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason?: string | null;
  requestId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export async function writeAudit(db: AuditDb, input: AuditInput) {
  await db.insert(schema.auditLogs).values({
    actorUserId: input.actorUserId ?? null,
    practiceId: input.practiceId ?? null,
    patientId: input.patientId ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    oldValues: input.oldValues ?? null,
    newValues: input.newValues ?? null,
    reason: input.reason ?? null,
    requestId: input.requestId ?? null,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
  });
}