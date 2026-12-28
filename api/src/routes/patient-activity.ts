import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { ApiError } from "../lib/errors.js";
import { pageQuerySchema, toPage } from "../lib/pagination.js";
import { describePatientActivity, PATIENT_ACTIVITY_ENTITY_TYPES } from "../lib/patient-activity.js";
import { canViewPatientInPractice, assertPracticeAccess } from "../lib/permissions.js";
import { formatActorName } from "../lib/practice-activity.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { resolveAuditSearchScope } from "./audit.js";

const activityQuerySchema = pageQuerySchema(20).extend({
  practiceId: z.string().uuid(),
});

const actorUser = alias(schema.users, "actor_user");
const actorPerson = alias(schema.persons, "actor_person");
const actorDoctor = alias(schema.doctorProfiles, "actor_doctor");
const relDoctor = alias(schema.doctorProfiles, "rel_doctor");
const relDoctorUser = alias(schema.users, "rel_doctor_user");
const relDoctorPerson = alias(schema.persons, "rel_doctor_person");

/**
 * Registration, demographic changes, and doctor links for one patient in one practice.
 * Same visibility as the audit log: doctors see every entry, staff only their own.
 */
export function patientActivityRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/patients/:patientId/activity", zValidator("query", activityQuerySchema), async (c) => {
    const patientId = c.req.param("patientId");
    const { cursor, limit, practiceId } = c.req.valid("query");
    const db = c.get("db");
    const userId = c.get("userId");

    const access = await assertPracticeAccess(db, userId, practiceId);
    const scope = resolveAuditSearchScope(access);
    if (!scope) {
      throw new ApiError(403, "You cannot view activity for this practice", "forbidden");
    }
    if (!(await canViewPatientInPractice(db, access, patientId))) {
      throw new ApiError(403, "You cannot access this patient in this practice", "forbidden");
    }

    const filters: SQL[] = [
      eq(schema.auditLogs.practiceId, practiceId),
      eq(schema.auditLogs.patientId, patientId),
      inArray(schema.auditLogs.entityType, [...PATIENT_ACTIVITY_ENTITY_TYPES]),
    ];
    if (scope === "staff_own") filters.push(eq(schema.auditLogs.actorUserId, userId));
    if (cursor) {
      filters.push(
        sql`(${schema.auditLogs.occurredAt}, ${schema.auditLogs.id}) < (select cursor_log.occurred_at, cursor_log.id from audit_logs cursor_log where cursor_log.id = ${cursor})`,
      );
    }

    const rows = await db
      .select({
        id: schema.auditLogs.id,
        entityType: schema.auditLogs.entityType,
        action: schema.auditLogs.action,
        oldValues: schema.auditLogs.oldValues,
        newValues: schema.auditLogs.newValues,
        reason: schema.auditLogs.reason,
        occurredAt: schema.auditLogs.occurredAt,
        actorFirstName: actorPerson.firstName,
        actorLastName: actorPerson.lastName,
        actorDoctorId: actorDoctor.id,
        doctorFirstName: relDoctorPerson.firstName,
        doctorLastName: relDoctorPerson.lastName,
      })
      .from(schema.auditLogs)
      .leftJoin(actorUser, eq(actorUser.id, schema.auditLogs.actorUserId))
      .leftJoin(actorPerson, eq(actorPerson.id, actorUser.personId))
      .leftJoin(actorDoctor, eq(actorDoctor.userId, actorUser.id))
      .leftJoin(
        schema.doctorPatientRelationships,
        and(
          eq(schema.auditLogs.entityType, "doctor_patient_relationship"),
          eq(schema.doctorPatientRelationships.id, schema.auditLogs.entityId),
        ),
      )
      .leftJoin(relDoctor, eq(relDoctor.id, schema.doctorPatientRelationships.doctorId))
      .leftJoin(relDoctorUser, eq(relDoctorUser.id, relDoctor.userId))
      .leftJoin(relDoctorPerson, eq(relDoctorPerson.id, relDoctorUser.personId))
      .where(and(...filters))
      .orderBy(desc(schema.auditLogs.occurredAt), desc(schema.auditLogs.id))
      .limit(limit + 1);

    const { items: page, nextCursor } = toPage(rows, limit);

    const entries = page.map((row) => {
      const doctorName = row.doctorFirstName
        ? formatActorName(row.doctorFirstName, row.doctorLastName, true)
        : null;
      return {
        id: row.id,
        entityType: row.entityType,
        action: row.action,
        occurredAt: row.occurredAt,
        actorName: formatActorName(row.actorFirstName, row.actorLastName, row.actorDoctorId != null),
        summary: describePatientActivity({ ...row, doctorName }),
      };
    });

    return c.json({ data: { entries, nextCursor } });
  });

  return app;
}
