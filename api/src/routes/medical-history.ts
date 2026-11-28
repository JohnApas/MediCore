import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { ApiError } from "../lib/errors.js";
import { assertDoctorOnlyPatientAccess } from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const historyTypes = z.enum([
  "medical",
  "surgical",
  "family",
  "social",
  "allergy",
  "medication",
  "other",
]);

const historyContentSchema = z
  .object({
    title: z.string().max(500).optional(),
    notes: z.string().max(8000).optional(),
    source: z.enum(["patient_reported", "clinician"]).default("clinician"),
    substance: z.string().max(500).optional(),
    reaction: z.string().max(500).optional(),
    severity: z.string().max(64).optional(),
    medicationName: z.string().max(500).optional(),
    dose: z.string().max(200).optional(),
    frequency: z.string().max(200).optional(),
    conditionName: z.string().max(500).optional(),
    procedureName: z.string().max(500).optional(),
    relationship: z.string().max(200).optional(),
    onsetDate: z.string().max(32).optional(),
  })
  .passthrough();

const createSchema = z.object({
  practiceId: z.string().uuid(),
  historyType: historyTypes,
  content: historyContentSchema,
});

const patchSchema = z.object({
  practiceId: z.string().uuid(),
  content: historyContentSchema.optional(),
  status: z.enum(["active", "archived", "entered_in_error"]).optional(),
  reason: z.string().max(2000).optional(),
});

export function medicalHistoryRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/patients/:patientId/medical-history", async (c) => {
    const patientId = c.req.param("patientId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation_error");
    }
    const db = c.get("db");
    const userId = c.get("userId");

    await assertDoctorOnlyPatientAccess(db, userId, practiceId, patientId);

    const items = await db
      .select()
      .from(schema.patientMedicalHistories)
      .where(
        and(
          eq(schema.patientMedicalHistories.patientId, patientId),
          eq(schema.patientMedicalHistories.practiceId, practiceId),
        ),
      )
      .orderBy(desc(schema.patientMedicalHistories.updatedAt));

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      patientId,
      entityType: "medical_history",
      entityId: patientId,
      action: "viewed",
      newValues: { itemCount: items.length },
    });

    return c.json({ data: { items } });
  });

  app.get("/medical-history/:historyId/history", async (c) => {
    const historyId = c.req.param("historyId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation_error");
    }
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select()
      .from(schema.patientMedicalHistories)
      .where(eq(schema.patientMedicalHistories.id, historyId))
      .limit(1);
    const item = rows[0];
    if (!item || item.practiceId !== practiceId) {
      throw new ApiError(404, "History item not found", "not_found");
    }

    await assertDoctorOnlyPatientAccess(db, userId, practiceId, item.patientId);

    const history = await db
      .select()
      .from(schema.patientMedicalHistoryChangeLogs)
      .where(eq(schema.patientMedicalHistoryChangeLogs.medicalHistoryId, historyId))
      .orderBy(desc(schema.patientMedicalHistoryChangeLogs.changedAt));

    return c.json({ data: { history } });
  });

  app.post("/patients/:patientId/medical-history", zValidator("json", createSchema), async (c) => {
    const patientId = c.req.param("patientId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const { doctorProfileId } = await assertDoctorOnlyPatientAccess(
      db,
      userId,
      body.practiceId,
      patientId,
    );

    const created = await db.transaction(async (tx) => {
      const [item] = await tx
        .insert(schema.patientMedicalHistories)
        .values({
          patientId,
          practiceId: body.practiceId,
          doctorId: doctorProfileId,
          historyType: body.historyType,
          content: body.content,
          status: "active",
          recordedByUserId: userId,
        })
        .returning();

      await tx.insert(schema.patientMedicalHistoryChangeLogs).values({
        medicalHistoryId: item.id,
        action: "created",
        newValues: { historyType: body.historyType, content: body.content, status: "active" },
        changedByUserId: userId,
      });

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId,
        entityType: "medical_history",
        entityId: item.id,
        action: "created",
        newValues: { historyType: body.historyType, status: "active" },
      });

      return item;
    });

    return c.json({ data: { item: created } }, 201);
  });

  app.patch("/medical-history/:historyId", zValidator("json", patchSchema), async (c) => {
    const historyId = c.req.param("historyId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select()
      .from(schema.patientMedicalHistories)
      .where(eq(schema.patientMedicalHistories.id, historyId))
      .limit(1);
    const existing = rows[0];
    if (!existing || existing.practiceId !== body.practiceId) {
      throw new ApiError(404, "History item not found", "not_found");
    }

    await assertDoctorOnlyPatientAccess(db, userId, body.practiceId, existing.patientId);

    if (Object.keys(body).filter((k) => k !== "practiceId").length === 0) {
      throw new ApiError(400, "No updates provided", "no_changes");
    }

    const updated = await db.transaction(async (tx) => {
      const nextContent = body.content ?? existing.content;
      const nextStatus = body.status ?? existing.status;

      const [item] = await tx
        .update(schema.patientMedicalHistories)
        .set({
          content: nextContent,
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(schema.patientMedicalHistories.id, historyId))
        .returning();

      const action = body.status === "archived" ? "archived" : "updated";

      await tx.insert(schema.patientMedicalHistoryChangeLogs).values({
        medicalHistoryId: historyId,
        action,
        oldValues: {
          content: existing.content,
          status: existing.status,
        },
        newValues: {
          content: nextContent,
          status: nextStatus,
        },
        changedByUserId: userId,
        reason: body.reason ?? null,
      });

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId: existing.patientId,
        entityType: "medical_history",
        entityId: historyId,
        action,
        oldValues: { status: existing.status },
        newValues: { status: nextStatus },
        reason: body.reason ?? undefined,
      });

      return item;
    });

    return c.json({ data: { item: updated } });
  });

  return app;
}