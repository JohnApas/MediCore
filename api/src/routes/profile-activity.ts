import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Hono } from "hono";
import * as schema from "../db/schema.js";
import { pageQuerySchema, toPage } from "../lib/pagination.js";
import { describeProfileActivity, formatProfileActorName } from "../lib/profile-activity.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const actorUser = alias(schema.users, "actor_user");
const actorPerson = alias(schema.persons, "actor_person");
const actorDoctor = alias(schema.doctorProfiles, "actor_doctor");

/** Signed-in user's own profile updates. Registration `created` rows stay out. */
export function profileActivityRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/profile-activity", zValidator("query", pageQuerySchema(20)), async (c) => {
    const { cursor, limit } = c.req.valid("query");
    const db = c.get("db");
    const userId = c.get("userId");

    const filters: SQL[] = [
      eq(schema.auditLogs.entityType, "user"),
      eq(schema.auditLogs.entityId, userId),
      eq(schema.auditLogs.action, "updated"),
      eq(schema.auditLogs.actorUserId, userId),
    ];
    if (cursor) {
      filters.push(
        sql`(${schema.auditLogs.occurredAt}, ${schema.auditLogs.id}) < (select cursor_log.occurred_at, cursor_log.id from audit_logs cursor_log where cursor_log.id = ${cursor})`,
      );
    }

    const rows = await db
      .select({
        id: schema.auditLogs.id,
        action: schema.auditLogs.action,
        oldValues: schema.auditLogs.oldValues,
        newValues: schema.auditLogs.newValues,
        occurredAt: schema.auditLogs.occurredAt,
        actorFirstName: actorPerson.firstName,
        actorMiddleName: actorPerson.middleName,
        actorLastName: actorPerson.lastName,
        actorDoctorId: actorDoctor.id,
      })
      .from(schema.auditLogs)
      .leftJoin(actorUser, eq(actorUser.id, schema.auditLogs.actorUserId))
      .leftJoin(actorPerson, eq(actorPerson.id, actorUser.personId))
      .leftJoin(actorDoctor, eq(actorDoctor.userId, actorUser.id))
      .where(and(...filters))
      .orderBy(desc(schema.auditLogs.occurredAt), desc(schema.auditLogs.id))
      .limit(limit + 1);

    const { items: page, nextCursor } = toPage(rows, limit);

    const entries = page.map((row) => ({
      id: row.id,
      action: row.action,
      occurredAt: row.occurredAt,
      actorName: formatProfileActorName(
        row.actorFirstName,
        row.actorMiddleName,
        row.actorLastName,
        row.actorDoctorId != null,
      ),
      summary: describeProfileActivity(row.oldValues, row.newValues),
    }));

    return c.json({ data: { entries, nextCursor } });
  });

  return app;
}
