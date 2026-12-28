import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { ApiError } from "../lib/errors.js";
import {
  assertCanMakePracticeChanges,
  assertPracticeAccess,
  canViewPatientInPractice,
} from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const createRelationshipSchema = z.object({
  doctorId: z.string().uuid(),
  patientId: z.string().uuid(),
  practiceId: z.string().uuid(),
  relationshipType: z.enum(["primary", "consulting", "referred", "other"]).default("primary"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const endRelationshipSchema = z.object({
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().max(500).optional(),
});

export function relationshipRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.post("/doctor-patient-relationships", zValidator("json", createRelationshipSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const access = await assertPracticeAccess(db, userId, body.practiceId);
    if (!access.asDoctor && !access.asStaff) {
      throw new ApiError(403, "Forbidden", "forbidden");
    }
    assertCanMakePracticeChanges(access);

    const doctorInPractice = await db
      .select({ id: schema.practiceDoctors.id })
      .from(schema.practiceDoctors)
      .where(
        and(
          eq(schema.practiceDoctors.practiceId, body.practiceId),
          eq(schema.practiceDoctors.doctorId, body.doctorId),
          eq(schema.practiceDoctors.status, "active"),
        ),
      )
      .limit(1);
    if (!doctorInPractice[0]) {
      throw new ApiError(400, "Doctor is not active in this practice", "validation");
    }

    const patientExists = await db
      .select({ id: schema.patientProfiles.id })
      .from(schema.patientProfiles)
      .where(eq(schema.patientProfiles.id, body.patientId))
      .limit(1);
    if (!patientExists[0]) {
      throw new ApiError(404, "Patient not found", "not_found");
    }

    const duplicate = await db
      .select({ id: schema.doctorPatientRelationships.id })
      .from(schema.doctorPatientRelationships)
      .where(
        and(
          eq(schema.doctorPatientRelationships.practiceId, body.practiceId),
          eq(schema.doctorPatientRelationships.doctorId, body.doctorId),
          eq(schema.doctorPatientRelationships.patientId, body.patientId),
          eq(schema.doctorPatientRelationships.status, "active"),
        ),
      )
      .limit(1);
    if (duplicate[0]) {
      throw new ApiError(409, "An active relationship already exists", "duplicate_relationship");
    }

    const [relationship] = await db
      .insert(schema.doctorPatientRelationships)
      .values({
        doctorId: body.doctorId,
        patientId: body.patientId,
        practiceId: body.practiceId,
        relationshipType: body.relationshipType,
        status: "active",
        startDate: body.startDate,
        createdByUserId: userId,
      })
      .returning();

    await writeAudit(db, {
      actorUserId: userId,
      practiceId: body.practiceId,
      patientId: body.patientId,
      entityType: "doctor_patient_relationship",
      entityId: relationship.id,
      action: "created",
      newValues: body,
    });

    return c.json({ data: { relationship } }, 201);
  });

  app.post(
    "/doctor-patient-relationships/:relationshipId/end",
    zValidator("json", endRelationshipSchema),
    async (c) => {
      const relationshipId = c.req.param("relationshipId");
      const body = c.req.valid("json");
      const db = c.get("db");
      const userId = c.get("userId");

      const rows = await db
        .select()
        .from(schema.doctorPatientRelationships)
        .where(eq(schema.doctorPatientRelationships.id, relationshipId))
        .limit(1);
      const existing = rows[0];
      if (!existing) {
        throw new ApiError(404, "Relationship not found", "not_found");
      }

      const access = await assertPracticeAccess(db, userId, existing.practiceId);
      if (!access.asDoctor) {
        throw new ApiError(403, "Only doctors can end relationships", "forbidden");
      }

      const canView = await canViewPatientInPractice(db, access, existing.patientId);
      if (!canView) {
        throw new ApiError(403, "Forbidden", "forbidden");
      }

      const [updated] = await db
        .update(schema.doctorPatientRelationships)
        .set({
          status: "ended",
          endDate: body.endDate,
          updatedAt: new Date(),
        })
        .where(eq(schema.doctorPatientRelationships.id, relationshipId))
        .returning();

      await writeAudit(db, {
        actorUserId: userId,
        practiceId: existing.practiceId,
        patientId: existing.patientId,
        entityType: "doctor_patient_relationship",
        entityId: relationshipId,
        action: "updated",
        oldValues: { status: existing.status },
        newValues: { status: "ended", endDate: body.endDate },
        reason: body.reason,
      });

      return c.json({ data: { relationship: updated } });
    },
  );

  return app;
}