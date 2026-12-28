import { zValidator } from "@hono/zod-validator";
import { and, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { ApiError } from "../lib/errors.js";
import {
  assertPracticeAccess,
  listAccessiblePracticeIds,
  listSuspendedStaffPracticeIds,
} from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const createPracticeSchema = z.object({
  name: z.string().min(2).max(200),
  timezone: z.string().max(64).default("Asia/Manila"),
});

const updatePracticeSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  timezone: z.string().max(64).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export function practiceRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const accessibleIds = await listAccessiblePracticeIds(db, userId);
    const suspendedIds = (await listSuspendedStaffPracticeIds(db, userId)).filter(
      (id) => !accessibleIds.includes(id),
    );
    const ids = [...accessibleIds, ...suspendedIds];
    if (ids.length === 0) {
      return c.json({ data: { practices: [] } });
    }

    const rows = await db
      .select({
        id: schema.practices.id,
        name: schema.practices.name,
        timezone: schema.practices.timezone,
        status: schema.practices.status,
        ownerDoctorId: schema.practices.ownerDoctorId,
      })
      .from(schema.practices)
      .where(inArray(schema.practices.id, ids));

    const practices = rows.map((row) => ({
      ...row,
      accessStatus: suspendedIds.includes(row.id) ? "suspended" : "active",
    }));

    return c.json({ data: { practices } });
  });

  app.post("/", zValidator("json", createPracticeSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const doctor = await db
      .select({ id: schema.doctorProfiles.id })
      .from(schema.doctorProfiles)
      .where(eq(schema.doctorProfiles.userId, userId))
      .limit(1);
    const doctorProfile = doctor[0];
    if (!doctorProfile) {
      throw new ApiError(403, "Only doctors can create a practice", "doctor_required");
    }

    const practice = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.practices)
        .values({
          name: body.name,
          timezone: body.timezone,
          ownerDoctorId: doctorProfile.id,
        })
        .returning();

      await tx.insert(schema.practiceDoctors).values({
        practiceId: created.id,
        doctorId: doctorProfile.id,
        membershipRole: "owner",
        status: "active",
      });

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: created.id,
        entityType: "practice",
        entityId: created.id,
        action: "created",
        newValues: { name: created.name },
      });

      return created;
    });

    return c.json({ data: { practice } }, 201);
  });

  app.get("/:practiceId/doctors", async (c) => {
    const practiceId = c.req.param("practiceId");
    const db = c.get("db");
    const userId = c.get("userId");
    await assertPracticeAccess(db, userId, practiceId);

    const doctors = await db
      .select({
        doctorId: schema.practiceDoctors.doctorId,
        membershipRole: schema.practiceDoctors.membershipRole,
        firstName: schema.persons.firstName,
        lastName: schema.persons.lastName,
        licenseNumber: schema.doctorProfiles.licenseNumber,
      })
      .from(schema.practiceDoctors)
      .innerJoin(schema.doctorProfiles, eq(schema.doctorProfiles.id, schema.practiceDoctors.doctorId))
      .innerJoin(schema.users, eq(schema.users.id, schema.doctorProfiles.userId))
      .innerJoin(schema.persons, eq(schema.persons.id, schema.users.personId))
      .where(
        and(
          eq(schema.practiceDoctors.practiceId, practiceId),
          eq(schema.practiceDoctors.status, "active"),
        ),
      );

    return c.json({ data: { doctors } });
  });

  app.get("/:practiceId", async (c) => {
    const practiceId = c.req.param("practiceId");
    const db = c.get("db");
    const userId = c.get("userId");
    await assertPracticeAccess(db, userId, practiceId);

    const rows = await db
      .select()
      .from(schema.practices)
      .where(eq(schema.practices.id, practiceId))
      .limit(1);
    const practice = rows[0];
    if (!practice) {
      throw new ApiError(404, "Practice not found", "not_found");
    }

    return c.json({ data: { practice } });
  });

  app.patch("/:practiceId", zValidator("json", updatePracticeSchema), async (c) => {
    const practiceId = c.req.param("practiceId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    if (!access.asDoctor) {
      throw new ApiError(403, "Only doctors can update practice settings", "forbidden");
    }

    const rows = await db
      .select()
      .from(schema.practices)
      .where(eq(schema.practices.id, practiceId))
      .limit(1);
    const before = rows[0];
    if (!before) {
      throw new ApiError(404, "Practice not found", "not_found");
    }

    const [updated] = await db
      .update(schema.practices)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(schema.practices.id, practiceId))
      .returning();

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      entityType: "practice",
      entityId: practiceId,
      action: "updated",
      oldValues: { name: before.name, timezone: before.timezone, status: before.status },
      newValues: body,
    });

    return c.json({ data: { practice: updated } });
  });

  return app;
}