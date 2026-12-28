import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { pageQuerySchema, toPage } from "../lib/pagination.js";
import {
  describePracticeActivity,
  formatActorName,
  PRACTICE_ACTIVITY_ENTITY_TYPES,
} from "../lib/practice-activity.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const activityQuerySchema = pageQuerySchema(20).extend({
  practiceId: z.string().uuid().optional(),
});

const actorUser = alias(schema.users, "actor_user");
const actorPerson = alias(schema.persons, "actor_person");
const actorDoctor = alias(schema.doctorProfiles, "actor_doctor");
const subjectUser = alias(schema.users, "subject_user");
const subjectPerson = alias(schema.persons, "subject_person");

/**
 * Practice setup and team activity across the caller's practices.
 * Doctors see every entry for practices where they are an active doctor;
 * everyone also sees their own actions (staff only ever see their own).
 * `practiceId` narrows to one practice without widening those visibility rules.
 */
export function practiceActivityRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/practice-activity", zValidator("query", activityQuerySchema), async (c) => {
    const { cursor, limit, practiceId } = c.req.valid("query");
    const db = c.get("db");
    const userId = c.get("userId");

    const doctorPractices = await db
      .select({ practiceId: schema.practiceDoctors.practiceId })
      .from(schema.practiceDoctors)
      .innerJoin(schema.doctorProfiles, eq(schema.doctorProfiles.id, schema.practiceDoctors.doctorId))
      .where(and(eq(schema.doctorProfiles.userId, userId), eq(schema.practiceDoctors.status, "active")));
    const doctorPracticeIds = doctorPractices.map((row) => row.practiceId);

    const visibility =
      doctorPracticeIds.length > 0
        ? or(inArray(schema.auditLogs.practiceId, doctorPracticeIds), eq(schema.auditLogs.actorUserId, userId))
        : eq(schema.auditLogs.actorUserId, userId);

    const filters: SQL[] = [inArray(schema.auditLogs.entityType, [...PRACTICE_ACTIVITY_ENTITY_TYPES])];
    if (visibility) filters.push(visibility);
    if (practiceId) filters.push(eq(schema.auditLogs.practiceId, practiceId));
    if (cursor) {
      filters.push(
        sql`(${schema.auditLogs.occurredAt}, ${schema.auditLogs.id}) < (select cursor_log.occurred_at, cursor_log.id from audit_logs cursor_log where cursor_log.id = ${cursor})`,
      );
    }

    const rows = await db
      .select({
        id: schema.auditLogs.id,
        practiceId: schema.auditLogs.practiceId,
        practiceName: schema.practices.name,
        entityType: schema.auditLogs.entityType,
        action: schema.auditLogs.action,
        oldValues: schema.auditLogs.oldValues,
        newValues: schema.auditLogs.newValues,
        occurredAt: schema.auditLogs.occurredAt,
        actorFirstName: actorPerson.firstName,
        actorLastName: actorPerson.lastName,
        actorDoctorId: actorDoctor.id,
        subjectFirstName: subjectPerson.firstName,
        subjectLastName: subjectPerson.lastName,
      })
      .from(schema.auditLogs)
      .leftJoin(schema.practices, eq(schema.practices.id, schema.auditLogs.practiceId))
      .leftJoin(actorUser, eq(actorUser.id, schema.auditLogs.actorUserId))
      .leftJoin(actorPerson, eq(actorPerson.id, actorUser.personId))
      .leftJoin(actorDoctor, eq(actorDoctor.userId, actorUser.id))
      .leftJoin(
        schema.practiceStaffMemberships,
        and(
          eq(schema.auditLogs.entityType, "practice_staff_membership"),
          eq(schema.practiceStaffMemberships.id, schema.auditLogs.entityId),
        ),
      )
      .leftJoin(subjectUser, eq(subjectUser.id, schema.practiceStaffMemberships.userId))
      .leftJoin(subjectPerson, eq(subjectPerson.id, subjectUser.personId))
      .where(and(...filters))
      .orderBy(desc(schema.auditLogs.occurredAt), desc(schema.auditLogs.id))
      .limit(limit + 1);

    const { items: page, nextCursor } = toPage(rows, limit);

    const entries = page.map((row) => {
      const subjectName = [row.subjectFirstName, row.subjectLastName].filter(Boolean).join(" ") || null;
      return {
        id: row.id,
        practiceId: row.practiceId,
        practiceName: row.practiceName,
        entityType: row.entityType,
        action: row.action,
        occurredAt: row.occurredAt,
        actorName: formatActorName(row.actorFirstName, row.actorLastName, row.actorDoctorId != null),
        summary: describePracticeActivity({ ...row, subjectName }),
      };
    });

    return c.json({ data: { entries, nextCursor } });
  });

  return app;
}
