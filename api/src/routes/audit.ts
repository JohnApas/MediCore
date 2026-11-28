import { and, desc, eq, lt, type SQL } from "drizzle-orm";
import { Hono } from "hono";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { ApiError } from "../lib/errors.js";
import { assertPracticeAccess, type PracticeAccess } from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

export type AuditSearchScope = "doctor_practice" | "staff_own";

export function resolveAuditSearchScope(access: PracticeAccess): AuditSearchScope | null {
  if (access.asDoctor) return "doctor_practice";
  if (access.asStaff) return "staff_own";
  return null;
}

export function auditLogsRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/audit-logs", async (c) => {
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation_error");
    }

    const patientId = c.req.query("patientId");
    const entityType = c.req.query("entityType");
    const before = c.req.query("before");
    const limitRaw = c.req.query("limit");
    let limit = DEFAULT_LIMIT;
    if (limitRaw) {
      const parsed = Number.parseInt(limitRaw, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        limit = Math.min(parsed, MAX_LIMIT);
      }
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    const scope = resolveAuditSearchScope(access);
    if (!scope) {
      throw new ApiError(403, "You cannot view audit logs for this practice", "forbidden");
    }

    const filters: SQL[] = [eq(schema.auditLogs.practiceId, practiceId)];
    if (patientId) {
      filters.push(eq(schema.auditLogs.patientId, patientId));
    }
    if (entityType) {
      filters.push(eq(schema.auditLogs.entityType, entityType));
    }
    if (before) {
      const cursorDate = new Date(before);
      if (Number.isNaN(cursorDate.getTime())) {
        throw new ApiError(400, "Invalid before cursor", "validation_error");
      }
      filters.push(lt(schema.auditLogs.occurredAt, cursorDate));
    }
    if (scope === "staff_own") {
      filters.push(eq(schema.auditLogs.actorUserId, userId));
    }

    const entries = await db
      .select({
        id: schema.auditLogs.id,
        actorUserId: schema.auditLogs.actorUserId,
        practiceId: schema.auditLogs.practiceId,
        patientId: schema.auditLogs.patientId,
        entityType: schema.auditLogs.entityType,
        entityId: schema.auditLogs.entityId,
        action: schema.auditLogs.action,
        reason: schema.auditLogs.reason,
        occurredAt: schema.auditLogs.occurredAt,
      })
      .from(schema.auditLogs)
      .where(and(...filters))
      .orderBy(desc(schema.auditLogs.occurredAt))
      .limit(limit + 1);

    const hasMore = entries.length > limit;
    const page = hasMore ? entries.slice(0, limit) : entries;
    const nextBefore =
      hasMore && page.length > 0
        ? page[page.length - 1].occurredAt.toISOString()
        : null;

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      patientId: patientId ?? null,
      entityType: "audit_log",
      entityId: practiceId,
      action: "searched",
      newValues: {
        scope,
        resultCount: page.length,
        filters: { patientId: patientId ?? null, entityType: entityType ?? null },
      },
    });

    return c.json({
      data: {
        entries: page,
        nextBefore,
        scope,
      },
    });
  });

  return app;
}