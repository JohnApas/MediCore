import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import {
  assertAllowedDemographicPatch,
  buildChangeItems,
  getCurrentDemographicsVersion,
  mergeSnapshot,
  resolveApproverDoctorId,
  versionRowToSnapshot,
  type DemographicSnapshot,
} from "../lib/demographics.js";
import {
  canEditDemographicDraft,
  canSubmitDemographicDraft,
} from "../lib/demographic-policy.js";
import { ApiError } from "../lib/errors.js";
import {
  assertCanMakePracticeChanges,
  assertPracticeAccess,
  canProposeDemographicChanges,
  canViewPatientInPractice,
} from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const patchSchema = z.object({
  practiceId: z.string().uuid(),
  changes: z.record(z.string(), z.union([z.string(), z.null()])).optional(),
  proposedValues: z.record(z.string(), z.union([z.string(), z.null()])).optional(),
  changeSummary: z.string().max(2000).optional(),
});

const submitSchema = z.object({
  changeSummary: z.string().max(2000).optional(),
});

export function demographicsRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.post("/patients/:patientId/demographic-requests", zValidator("json", patchSchema), async (c) => {
    const patientId = c.req.param("patientId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const access = await assertPracticeAccess(db, userId, body.practiceId);
    assertCanMakePracticeChanges(access);
    if (!canProposeDemographicChanges(access)) {
      throw new ApiError(403, "Your role cannot propose demographic changes", "forbidden");
    }
    if (!(await canViewPatientInPractice(db, access, patientId))) {
      throw new ApiError(403, "Patient not accessible in this practice", "forbidden");
    }

    const currentVersion = await getCurrentDemographicsVersion(db, patientId);
    const base = versionRowToSnapshot(currentVersion);
    const patch = { ...body.changes, ...body.proposedValues };
    assertAllowedDemographicPatch(patch);
    const proposed = mergeSnapshot(base, patch as Partial<DemographicSnapshot>);
    const items = buildChangeItems(base, proposed);
    if (items.length === 0) {
      throw new ApiError(400, "No demographic changes detected", "no_changes");
    }

    const approverDoctorId = await resolveApproverDoctorId(db, body.practiceId, patientId);

    const request = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.patientDemographicChangeRequests)
        .values({
          patientId,
          practiceId: body.practiceId,
          submittedByUserId: userId,
          assignedApproverDoctorId: approverDoctorId,
          baseDemographicsVersionId: currentVersion.id,
          status: "draft",
          proposedValues: proposed,
          changeSummary: body.changeSummary ?? null,
        })
        .returning();

      await tx.insert(schema.patientDemographicChangeItems).values(
        items.map((item) => ({
          changeRequestId: created.id,
          fieldName: item.fieldName,
          oldValue: item.oldValue,
          newValue: item.newValue,
        })),
      );

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId,
        entityType: "demographic_request",
        entityId: created.id,
        action: "created",
        newValues: { status: "draft", fieldCount: items.length, fields: items.map((item) => item.fieldName) },
      });

      return created;
    });

    const changeItems = await db
      .select()
      .from(schema.patientDemographicChangeItems)
      .where(eq(schema.patientDemographicChangeItems.changeRequestId, request.id));

    return c.json({ data: { request, items: changeItems, before: base, after: proposed } }, 201);
  });

  app.get("/patients/:patientId/demographic-requests", async (c) => {
    const patientId = c.req.param("patientId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation");
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    if (!(await canViewPatientInPractice(db, access, patientId))) {
      throw new ApiError(403, "Forbidden", "forbidden");
    }

    const requests = await db
      .select()
      .from(schema.patientDemographicChangeRequests)
      .where(
        and(
          eq(schema.patientDemographicChangeRequests.patientId, patientId),
          eq(schema.patientDemographicChangeRequests.practiceId, practiceId),
        ),
      )
      .orderBy(desc(schema.patientDemographicChangeRequests.createdAt));

    return c.json({ data: { requests } });
  });

  app.get("/demographic-requests/:requestId", async (c) => {
    const requestId = c.req.param("requestId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation");
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);

    const rows = await db
      .select()
      .from(schema.patientDemographicChangeRequests)
      .where(eq(schema.patientDemographicChangeRequests.id, requestId))
      .limit(1);
    const request = rows[0];
    if (!request || request.practiceId !== practiceId) {
      throw new ApiError(404, "Request not found", "not_found");
    }

    if (!(await canViewPatientInPractice(db, access, request.patientId))) {
      throw new ApiError(403, "Forbidden", "forbidden");
    }

    const items = await db
      .select()
      .from(schema.patientDemographicChangeItems)
      .where(eq(schema.patientDemographicChangeItems.changeRequestId, requestId));

    const baseVersion = await db
      .select()
      .from(schema.patientDemographicsVersions)
      .where(eq(schema.patientDemographicsVersions.id, request.baseDemographicsVersionId))
      .limit(1);

    const before = baseVersion[0] ? versionRowToSnapshot(baseVersion[0]) : null;
    const after = request.proposedValues as DemographicSnapshot;
    const current = await getCurrentDemographicsVersion(db, request.patientId).catch(() => null);
    const isStale = current ? current.id !== request.baseDemographicsVersionId : false;

    return c.json({
      data: {
        request,
        items,
        before,
        after,
        isStale,
        currentDemographicsVersionId: current?.id ?? null,
      },
    });
  });

  app.patch("/demographic-requests/:requestId", zValidator("json", patchSchema), async (c) => {
    const requestId = c.req.param("requestId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const access = await assertPracticeAccess(db, userId, body.practiceId);
    assertCanMakePracticeChanges(access);
    if (!canProposeDemographicChanges(access)) {
      throw new ApiError(403, "Forbidden", "forbidden");
    }

    const rows = await db
      .select()
      .from(schema.patientDemographicChangeRequests)
      .where(eq(schema.patientDemographicChangeRequests.id, requestId))
      .limit(1);
    const request = rows[0];
    if (!request || request.practiceId !== body.practiceId) {
      throw new ApiError(404, "Request not found", "not_found");
    }
    if (!canEditDemographicDraft(request.status)) {
      throw new ApiError(400, "Only draft requests can be edited", "invalid_status");
    }
    if (request.submittedByUserId !== userId) {
      throw new ApiError(403, "Only the creator can edit this draft", "forbidden");
    }

    const baseVersion = await db
      .select()
      .from(schema.patientDemographicsVersions)
      .where(eq(schema.patientDemographicsVersions.id, request.baseDemographicsVersionId))
      .limit(1);
    const base = baseVersion[0] ? versionRowToSnapshot(baseVersion[0]) : versionRowToSnapshot(await getCurrentDemographicsVersion(db, request.patientId));

    const patch = { ...body.changes, ...body.proposedValues };
    assertAllowedDemographicPatch(patch);
    const proposed = mergeSnapshot(base, patch as Partial<DemographicSnapshot>);
    const items = buildChangeItems(base, proposed);
    if (items.length === 0) {
      throw new ApiError(400, "No demographic changes detected", "no_changes");
    }

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.patientDemographicChangeRequests)
        .set({
          proposedValues: proposed,
          changeSummary: body.changeSummary ?? request.changeSummary,
          updatedAt: new Date(),
        })
        .where(eq(schema.patientDemographicChangeRequests.id, requestId))
        .returning();

      await tx
        .delete(schema.patientDemographicChangeItems)
        .where(eq(schema.patientDemographicChangeItems.changeRequestId, requestId));

      await tx.insert(schema.patientDemographicChangeItems).values(
        items.map((item) => ({
          changeRequestId: requestId,
          fieldName: item.fieldName,
          oldValue: item.oldValue,
          newValue: item.newValue,
        })),
      );

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId: request.patientId,
        entityType: "demographic_request",
        entityId: requestId,
        action: "updated",
        newValues: { fieldCount: items.length, fields: items.map((item) => item.fieldName) },
      });

      return row;
    });

    const changeItems = await db
      .select()
      .from(schema.patientDemographicChangeItems)
      .where(eq(schema.patientDemographicChangeItems.changeRequestId, requestId));

    return c.json({ data: { request: updated, items: changeItems, before: base, after: proposed } });
  });

  app.post("/demographic-requests/:requestId/submit", zValidator("json", submitSchema), async (c) => {
    const requestId = c.req.param("requestId");
    const body = c.req.valid("json");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId query is required", "validation");
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    assertCanMakePracticeChanges(access);

    const rows = await db
      .select()
      .from(schema.patientDemographicChangeRequests)
      .where(eq(schema.patientDemographicChangeRequests.id, requestId))
      .limit(1);
    const request = rows[0];
    if (!request || request.practiceId !== practiceId) {
      throw new ApiError(404, "Request not found", "not_found");
    }
    if (request.submittedByUserId !== userId && !access.asDoctor) {
      throw new ApiError(403, "Forbidden", "forbidden");
    }
    if (!canSubmitDemographicDraft(request.status)) {
      throw new ApiError(400, "Only draft requests can be submitted", "invalid_status");
    }

    const itemCount = await db
      .select({ id: schema.patientDemographicChangeItems.id })
      .from(schema.patientDemographicChangeItems)
      .where(eq(schema.patientDemographicChangeItems.changeRequestId, requestId));

    if (itemCount.length === 0) {
      throw new ApiError(400, "Request has no changes", "no_changes");
    }

    const current = await getCurrentDemographicsVersion(db, request.patientId);
    const isStale = current.id !== request.baseDemographicsVersionId;

    const [updated] = await db
      .update(schema.patientDemographicChangeRequests)
      .set({
        status: "for_approval",
        submittedAt: new Date(),
        changeSummary: body.changeSummary ?? request.changeSummary,
        updatedAt: new Date(),
      })
      .where(eq(schema.patientDemographicChangeRequests.id, requestId))
      .returning();

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      patientId: request.patientId,
      entityType: "demographic_request",
      entityId: requestId,
      action: "submitted",
      newValues: { status: "for_approval", isStale },
    });

    return c.json({ data: { request: updated, isStale } });
  });

  return app;
}