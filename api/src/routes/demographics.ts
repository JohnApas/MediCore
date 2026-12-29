import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import {
  applyDemographicsVersion,
  assertAllowedDemographicPatch,
  assertEligibleApprover,
  buildChangeItems,
  changeAuditValues,
  getCurrentDemographicsVersion,
  mergeSnapshot,
  normalizeDemographicPatch,
  requestAuditValues,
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
  canEditDemographicsDirectly,
  canProposeDemographicChanges,
  canViewPatientInPractice,
} from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const valuesSchema = z.record(z.string(), z.union([z.string(), z.null()]));
const remarksSchema = z.string().trim().min(1, "Remarks are required").max(2000);

const createSchema = z.object({
  practiceId: z.string().uuid(),
  changes: valuesSchema.optional(),
  proposedValues: valuesSchema.optional(),
  changeSummary: remarksSchema,
  approverDoctorId: z.string().uuid(),
});

const patchSchema = createSchema.extend({
  approverDoctorId: z.string().uuid().optional(),
});

const submitSchema = z.object({
  changeSummary: remarksSchema.optional(),
});

const directChangeSchema = z.object({
  practiceId: z.string().uuid(),
  baseDemographicsVersionId: z.string().uuid(),
  proposedValues: valuesSchema,
  changeSummary: remarksSchema,
});

function patchFromBody(body: { changes?: Record<string, string | null>; proposedValues?: Record<string, string | null> }) {
  return normalizeDemographicPatch({ ...body.changes, ...body.proposedValues });
}

export function demographicsRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.post("/patients/:patientId/demographic-requests", zValidator("json", createSchema), async (c) => {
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
    const patch = patchFromBody(body);
    assertAllowedDemographicPatch(patch, base);
    const proposed = mergeSnapshot(base, patch);
    const items = buildChangeItems(base, proposed);
    if (items.length === 0) {
      throw new ApiError(400, "No demographic changes detected", "no_changes");
    }

    const approver = await assertEligibleApprover(db, body.practiceId, patientId, body.approverDoctorId);

    const request = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.patientDemographicChangeRequests)
        .values({
          patientId,
          practiceId: body.practiceId,
          submittedByUserId: userId,
          assignedApproverDoctorId: approver.doctorId,
          baseDemographicsVersionId: currentVersion.id,
          status: "draft",
          proposedValues: proposed,
          changeSummary: body.changeSummary,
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
        newValues: {
          status: "draft",
          ...changeAuditValues(items, body.changeSummary),
          approverDoctorId: approver.doctorId,
          approverName: approver.displayName,
        },
      });

      return created;
    });

    const changeItems = await db
      .select()
      .from(schema.patientDemographicChangeItems)
      .where(eq(schema.patientDemographicChangeItems.changeRequestId, request.id));

    return c.json({ data: { request, items: changeItems, before: base, after: proposed } }, 201);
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

    const patch = patchFromBody(body);
    assertAllowedDemographicPatch(patch, base);
    const proposed = mergeSnapshot(base, patch);
    const items = buildChangeItems(base, proposed);
    if (items.length === 0) {
      throw new ApiError(400, "No demographic changes detected", "no_changes");
    }

    const approver = await assertEligibleApprover(
      db,
      body.practiceId,
      request.patientId,
      body.approverDoctorId ?? request.assignedApproverDoctorId,
    );

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.patientDemographicChangeRequests)
        .set({
          proposedValues: proposed,
          changeSummary: body.changeSummary,
          assignedApproverDoctorId: approver.doctorId,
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
        newValues: {
          ...changeAuditValues(items, body.changeSummary),
          approverDoctorId: approver.doctorId,
          approverName: approver.displayName,
        },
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

    const approver = await assertEligibleApprover(
      db,
      practiceId,
      request.patientId,
      request.assignedApproverDoctorId,
    );

    const current = await getCurrentDemographicsVersion(db, request.patientId);
    const isStale = current.id !== request.baseDemographicsVersionId;
    const remarks = body.changeSummary ?? request.changeSummary;

    const [updated] = await db
      .update(schema.patientDemographicChangeRequests)
      .set({
        status: "for_approval",
        submittedAt: new Date(),
        changeSummary: remarks,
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
      newValues: {
        status: "for_approval",
        isStale,
        ...(await requestAuditValues(db, requestId, remarks)),
        approverDoctorId: approver.doctorId,
        approverName: approver.displayName,
      },
    });

    return c.json({ data: { request: updated, isStale } });
  });

  app.post(
    "/patients/:patientId/demographic-changes",
    zValidator("json", directChangeSchema),
    async (c) => {
      const patientId = c.req.param("patientId");
      const body = c.req.valid("json");
      const db = c.get("db");
      const userId = c.get("userId");

      const access = await assertPracticeAccess(db, userId, body.practiceId);
      const doctorId = access.doctorProfileId;
      if (!doctorId || !(await canEditDemographicsDirectly(db, access, patientId))) {
        throw new ApiError(
          403,
          "Only a doctor actively linked to this patient can change demographics without approval",
          "forbidden",
        );
      }

      const result = await db.transaction(async (tx) => {
        const [profile] = await tx
          .select({ currentId: schema.patientProfiles.currentDemographicsVersionId })
          .from(schema.patientProfiles)
          .where(eq(schema.patientProfiles.id, patientId))
          .for("update")
          .limit(1);
        if (!profile) {
          throw new ApiError(404, "Patient not found", "not_found");
        }
        if (profile.currentId !== body.baseDemographicsVersionId) {
          throw new ApiError(
            409,
            "Demographics changed since you opened the form. Reload and try again.",
            "stale_base_version",
          );
        }

        const [baseRow] = await tx
          .select()
          .from(schema.patientDemographicsVersions)
          .where(eq(schema.patientDemographicsVersions.id, body.baseDemographicsVersionId))
          .limit(1);
        const base = versionRowToSnapshot(baseRow);
        const patch = patchFromBody(body);
        assertAllowedDemographicPatch(patch, base);
        const proposed = mergeSnapshot(base, patch);
        const items = buildChangeItems(base, proposed);
        if (items.length === 0) {
          throw new ApiError(400, "No demographic changes detected", "no_changes");
        }

        const version = await applyDemographicsVersion(tx, patientId, proposed, userId);
        const now = new Date();

        const [request] = await tx
          .insert(schema.patientDemographicChangeRequests)
          .values({
            patientId,
            practiceId: body.practiceId,
            submittedByUserId: userId,
            assignedApproverDoctorId: doctorId,
            baseDemographicsVersionId: body.baseDemographicsVersionId,
            status: "approved",
            proposedValues: proposed,
            changeSummary: body.changeSummary,
            submittedAt: now,
            reviewedByUserId: userId,
            reviewedAt: now,
            resultingVersionId: version.id,
          })
          .returning();

        await tx.insert(schema.patientDemographicChangeItems).values(
          items.map((item) => ({
            changeRequestId: request.id,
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
          entityId: request.id,
          action: "applied",
          newValues: {
            status: "approved",
            resultingVersionId: version.id,
            versionNumber: version.versionNumber,
            ...changeAuditValues(items, body.changeSummary),
          },
        });

        return { request, version };
      });

      return c.json({ data: result }, 201);
    },
  );

  return app;
}