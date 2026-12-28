import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import {
  changedFieldNames,
  getCurrentDemographicsVersion,
  snapshotToVersionInsert,
  syncPersonFromVersion,
  type DemographicSnapshot,
} from "../lib/demographics.js";
import { canDoctorDecideDemographic } from "../lib/demographic-policy.js";
import { ApiError } from "../lib/errors.js";
import { assertPracticeAccess, type PracticeAccess } from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const decisionSchema = z.object({
  reason: z.string().max(2000).optional(),
});

const denySchema = z.object({
  reason: z.string().min(1).max(2000),
});

async function loadRequestForDoctorReview(
  db: AuthBindings["Variables"]["db"],
  access: PracticeAccess,
  userId: string,
  requestId: string,
  practiceId: string,
) {
  if (!access.asDoctor || !access.doctorProfileId) {
    throw new ApiError(403, "Only doctors can review demographic requests", "forbidden");
  }

  const rows = await db
    .select()
    .from(schema.patientDemographicChangeRequests)
    .where(eq(schema.patientDemographicChangeRequests.id, requestId))
    .limit(1);
  const request = rows[0];
  if (!request || request.practiceId !== practiceId) {
    throw new ApiError(404, "Request not found", "not_found");
  }
  if (request.assignedApproverDoctorId !== access.doctorProfileId) {
    throw new ApiError(403, "You are not the assigned approver for this request", "forbidden");
  }
  if (request.submittedByUserId === userId && !access.asDoctor) {
    throw new ApiError(403, "You cannot approve your own request", "self_approval");
  }

  return request;
}

export function approvalsRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/approvals/demographics", async (c) => {
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation");
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    if (!access.asDoctor || !access.doctorProfileId) {
      return c.json({ data: { requests: [] } });
    }

    const rows = await db
      .select({
        id: schema.patientDemographicChangeRequests.id,
        patientId: schema.patientDemographicChangeRequests.patientId,
        status: schema.patientDemographicChangeRequests.status,
        changeSummary: schema.patientDemographicChangeRequests.changeSummary,
        submittedAt: schema.patientDemographicChangeRequests.submittedAt,
        submittedByUserId: schema.patientDemographicChangeRequests.submittedByUserId,
        baseDemographicsVersionId: schema.patientDemographicChangeRequests.baseDemographicsVersionId,
        patientNumber: schema.patientProfiles.patientNumber,
        firstName: schema.patientDemographicsVersions.firstName,
        lastName: schema.patientDemographicsVersions.lastName,
      })
      .from(schema.patientDemographicChangeRequests)
      .innerJoin(
        schema.patientProfiles,
        eq(schema.patientProfiles.id, schema.patientDemographicChangeRequests.patientId),
      )
      .innerJoin(
        schema.patientDemographicsVersions,
        eq(schema.patientProfiles.currentDemographicsVersionId, schema.patientDemographicsVersions.id),
      )
      .where(
        and(
          eq(schema.patientDemographicChangeRequests.practiceId, practiceId),
          eq(schema.patientDemographicChangeRequests.status, "for_approval"),
          eq(schema.patientDemographicChangeRequests.assignedApproverDoctorId, access.doctorProfileId),
        ),
      )
      .orderBy(desc(schema.patientDemographicChangeRequests.submittedAt));

    const currentPatients = await db
      .select({
        id: schema.patientProfiles.id,
        currentId: schema.patientProfiles.currentDemographicsVersionId,
      })
      .from(schema.patientProfiles);

    const currentMap = new Map(currentPatients.map((p) => [p.id, p.currentId]));

    const requests = rows.map((r) => ({
      ...r,
      isStale: currentMap.get(r.patientId) !== r.baseDemographicsVersionId,
    }));

    return c.json({ data: { requests } });
  });

  app.post("/demographic-requests/:requestId/approve", async (c) => {
    const requestId = c.req.param("requestId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation");
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    const body = await c.req.json().catch(() => ({}));
    const parsed = decisionSchema.safeParse(body);
    const reason = parsed.success ? parsed.data.reason : undefined;

    const request = await loadRequestForDoctorReview(db, access, userId, requestId, practiceId);
    if (!canDoctorDecideDemographic(request.status)) {
      throw new ApiError(400, "Request is not awaiting approval", "invalid_status");
    }
    if (access.asStaff && request.submittedByUserId === userId) {
      throw new ApiError(403, "You cannot approve your own request", "self_approval");
    }

    const current = await getCurrentDemographicsVersion(db, request.patientId);
    if (current.id !== request.baseDemographicsVersionId) {
      throw new ApiError(
        409,
        "Approved demographics changed since this request was created. Reconcile before approving.",
        "stale_base_version",
      );
    }

    const proposed = request.proposedValues as DemographicSnapshot;

    const result = await db.transaction(async (tx) => {
      const locked = await tx
        .select()
        .from(schema.patientDemographicChangeRequests)
        .where(
          and(
            eq(schema.patientDemographicChangeRequests.id, requestId),
            eq(schema.patientDemographicChangeRequests.status, "for_approval"),
          ),
        )
        .limit(1);
      if (!locked[0]) {
        throw new ApiError(409, "Request is no longer pending approval", "concurrent_update");
      }

      const maxVersion = await tx
        .select({ versionNumber: schema.patientDemographicsVersions.versionNumber })
        .from(schema.patientDemographicsVersions)
        .where(eq(schema.patientDemographicsVersions.patientId, request.patientId))
        .orderBy(desc(schema.patientDemographicsVersions.versionNumber))
        .limit(1);
      const nextVersion = (maxVersion[0]?.versionNumber ?? 0) + 1;

      const [newVersion] = await tx
        .insert(schema.patientDemographicsVersions)
        .values(snapshotToVersionInsert(request.patientId, nextVersion, proposed, userId))
        .returning();

      await tx
        .update(schema.patientProfiles)
        .set({
          currentDemographicsVersionId: newVersion.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.patientProfiles.id, request.patientId));

      await syncPersonFromVersion(tx, request.patientId, newVersion);

      const [approved] = await tx
        .update(schema.patientDemographicChangeRequests)
        .set({
          status: "approved",
          reviewedByUserId: userId,
          reviewedAt: new Date(),
          decisionReason: reason ?? null,
          resultingVersionId: newVersion.id,
          updatedAt: new Date(),
        })
        .where(eq(schema.patientDemographicChangeRequests.id, requestId))
        .returning();

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId,
        patientId: request.patientId,
        entityType: "demographic_request",
        entityId: requestId,
        action: "approved",
        newValues: {
          resultingVersionId: newVersion.id,
          versionNumber: nextVersion,
          fields: await changedFieldNames(tx, requestId),
        },
        reason: reason ?? null,
      });

      return { request: approved, version: newVersion };
    });

    return c.json({ data: result });
  });

  app.post(
    "/demographic-requests/:requestId/deny",
    zValidator("json", denySchema),
    async (c) => {
      const requestId = c.req.param("requestId");
      const body = c.req.valid("json");
      const practiceId = c.req.query("practiceId");
      if (!practiceId) {
        throw new ApiError(400, "practiceId is required", "validation");
      }

      const db = c.get("db");
      const userId = c.get("userId");
      const access = await assertPracticeAccess(db, userId, practiceId);

      const request = await loadRequestForDoctorReview(db, access, userId, requestId, practiceId);
      if (!canDoctorDecideDemographic(request.status)) {
        throw new ApiError(400, "Request is not awaiting approval", "invalid_status");
      }

      const [denied] = await db
        .update(schema.patientDemographicChangeRequests)
        .set({
          status: "denied",
          reviewedByUserId: userId,
          reviewedAt: new Date(),
          decisionReason: body.reason,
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
        action: "denied",
        newValues: { fields: await changedFieldNames(db, requestId) },
        reason: body.reason,
      });

      return c.json({ data: { request: denied } });
    },
  );

  return app;
}