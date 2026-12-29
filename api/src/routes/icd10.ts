import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, gt, ilike, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { canPatchIcd10Description, icd10StatusChangeAction } from "../lib/icd10-policy.js";
import { ApiError } from "../lib/errors.js";
import { assertDoctorProfileForUser, assertPracticeAccess } from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const createSchema = z.object({
  code: z.string().min(1).max(32),
  description: z.string().min(1).max(4000),
  categoryCode: z.string().max(32).optional(),
  source: z.string().max(64).default("local"),
  sourceVersion: z.string().max(64).optional(),
  reason: z.string().max(2000).optional(),
});

const patchSchema = z.object({
  description: z.string().min(1).max(4000).optional(),
  categoryCode: z.string().max(32).optional(),
  status: z.enum(["active", "inactive", "retired"]).optional(),
  reason: z.string().max(2000).optional(),
});

export function icd10Routes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  async function requireDoctor(db: AuthBindings["Variables"]["db"], userId: string) {
    return assertDoctorProfileForUser(db, userId);
  }

  app.get("/icd10", async (c) => {
    const q = c.req.query("q")?.trim();
    const status = c.req.query("status") ?? "active";
    const limit = Math.min(Number(c.req.query("limit") ?? 20), 100);
    const cursor = c.req.query("cursor");
    const db = c.get("db");
    const userId = c.get("userId");

    const practiceId = c.req.query("practiceId");
    if (practiceId) {
      await assertPracticeAccess(db, userId, practiceId);
    }

    const filters = [eq(schema.icd10Codes.status, status)];
    if (q) {
      filters.push(
        or(
          ilike(schema.icd10Codes.code, `%${q}%`),
          ilike(schema.icd10Codes.description, `%${q}%`),
        )!,
      );
    }

    if (cursor) {
      filters.push(
        sql`(${schema.icd10Codes.code}, ${schema.icd10Codes.id}) > (select cursor_code.code, cursor_code.id from icd10_codes cursor_code where cursor_code.id = ${cursor})`,
      );
    }

    const rows = await db
      .select()
      .from(schema.icd10Codes)
      .where(and(...filters))
      .orderBy(schema.icd10Codes.code, schema.icd10Codes.id)
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const codes = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? codes[codes.length - 1]?.id : null;

    return c.json({ data: { codes, nextCursor } });
  });

  app.get("/icd10/:codeId", async (c) => {
    const codeId = c.req.param("codeId");
    const db = c.get("db");

    const rows = await db
      .select()
      .from(schema.icd10Codes)
      .where(eq(schema.icd10Codes.id, codeId))
      .limit(1);
    const code = rows[0];
    if (!code) {
      throw new ApiError(404, "Code not found", "not_found");
    }

    return c.json({ data: { code } });
  });

  app.post("/icd10", zValidator("json", createSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");
    await requireDoctor(db, userId);

    const sourceVersion = body.sourceVersion ?? "custom";

    const created = await db.transaction(async (tx) => {
      const [code] = await tx
        .insert(schema.icd10Codes)
        .values({
          code: body.code.toUpperCase(),
          description: body.description,
          categoryCode: body.categoryCode ?? null,
          source: body.source,
          sourceVersion,
          status: "active",
          isCustom: body.source === "local" || body.source === "custom",
          createdByUserId: userId,
          updatedByUserId: userId,
        })
        .returning();

      await tx.insert(schema.icd10ChangeLogs).values({
        icd10CodeId: code.id,
        action: "created",
        newValues: code,
        changedByUserId: userId,
        reason: body.reason ?? null,
      });

      await writeAudit(tx, {
        actorUserId: userId,
        entityType: "icd10_code",
        entityId: code.id,
        action: "created",
        newValues: { code: code.code, description: code.description },
        reason: body.reason ?? null,
      });

      return code;
    });

    return c.json({ data: { code: created } }, 201);
  });

  app.patch("/icd10/:codeId", zValidator("json", patchSchema), async (c) => {
    const codeId = c.req.param("codeId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");
    await requireDoctor(db, userId);

    const rows = await db
      .select()
      .from(schema.icd10Codes)
      .where(eq(schema.icd10Codes.id, codeId))
      .limit(1);
    const before = rows[0];
    if (!before) {
      throw new ApiError(404, "Code not found", "not_found");
    }

    if (!canPatchIcd10Description(before.isCustom, body.description !== undefined)) {
      throw new ApiError(
        403,
        "Official catalogue entries cannot be edited; add a local custom code instead",
        "official_readonly",
      );
    }

    const status = body.status ?? before.status;
    const action = icd10StatusChangeAction(before.status, status);

    const updated = await db.transaction(async (tx) => {
      const [code] = await tx
        .update(schema.icd10Codes)
        .set({
          description: body.description ?? before.description,
          categoryCode: body.categoryCode ?? before.categoryCode,
          status,
          updatedByUserId: userId,
          updatedAt: new Date(),
          deletedAt: status === "retired" ? new Date() : null,
        })
        .where(eq(schema.icd10Codes.id, codeId))
        .returning();

      await tx.insert(schema.icd10ChangeLogs).values({
        icd10CodeId: codeId,
        action,
        oldValues: before,
        newValues: code,
        changedByUserId: userId,
        reason: body.reason ?? null,
      });

      await writeAudit(tx, {
        actorUserId: userId,
        entityType: "icd10_code",
        entityId: codeId,
        action,
        oldValues: { status: before.status, description: before.description },
        newValues: { status: code.status, description: code.description },
        reason: body.reason ?? null,
      });

      return code;
    });

    return c.json({ data: { code: updated } });
  });

  app.get("/icd10/:codeId/history", async (c) => {
    const codeId = c.req.param("codeId");
    const db = c.get("db");

    const logs = await db
      .select()
      .from(schema.icd10ChangeLogs)
      .where(eq(schema.icd10ChangeLogs.icd10CodeId, codeId))
      .orderBy(desc(schema.icd10ChangeLogs.changedAt));

    return c.json({ data: { history: logs } });
  });

  return app;
}