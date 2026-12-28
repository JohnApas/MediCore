import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { ApiError } from "../lib/errors.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { assertWithinRateLimit } from "../lib/rate-limit.js";
import { listAccessiblePracticeIds } from "../lib/permissions.js";
import {
  SESSION_COOKIE,
  createSession,
  deleteSession,
  resolveSessionUserId,
} from "../lib/session.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { GENDER_VALUES } from "../lib/genders.js";
import { REGISTRATION_ACCOUNT_TYPE_VALUES } from "../lib/registration-account-types.js";

const dateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, "Not a real calendar date")
  .refine((value) => value <= new Date().toISOString().slice(0, 10), "Date of birth cannot be in the future");

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(10),
  firstName: z.string().min(1).max(120),
  middleName: z.string().max(120).optional(),
  lastName: z.string().min(1).max(120),
  dateOfBirth: dateOfBirthSchema,
  gender: z.enum(GENDER_VALUES),
  accountType: z.enum(REGISTRATION_ACCOUNT_TYPE_VALUES),
  licenseNumber: z.string().min(3).max(64).optional(),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

const doctorOnboardingSchema = z.object({
  licenseNumber: z.string().min(3).max(64),
  professionalTitle: z.string().max(64).optional(),
});

export function authRoutes() {
  const app = new Hono<AuthBindings>();

  app.post("/register", zValidator("json", registerSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const env = c.get("env");

    if (body.accountType === "doctor" && !body.licenseNumber) {
      throw new ApiError(400, "License number is required for doctor accounts", "validation");
    }

    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, body.email))
      .limit(1);
    if (existing.length > 0) {
      throw new ApiError(409, "An account with this email already exists", "email_taken");
    }

    const passwordHash = await hashPassword(body.password);

    const result = await db.transaction(async (tx) => {
      const [person] = await tx
        .insert(schema.persons)
        .values({
          firstName: body.firstName,
          middleName: body.middleName,
          lastName: body.lastName,
          dateOfBirth: body.dateOfBirth,
          gender: body.gender,
        })
        .returning();

      const [user] = await tx
        .insert(schema.users)
        .values({
          personId: person.id,
          email: body.email,
          passwordHash,
          accountType: body.accountType,
          accountStatus: "active",
          emailVerifiedAt: new Date(),
        })
        .returning();

      if (body.accountType === "doctor" && body.licenseNumber) {
        await tx.insert(schema.doctorProfiles).values({
          userId: user.id,
          licenseNumber: body.licenseNumber,
          profileStatus: "verified",
        });
      }

      await writeAudit(tx, {
        actorUserId: user.id,
        entityType: "user",
        entityId: user.id,
        action: "created",
        newValues: { email: user.email, accountType: body.accountType },
      });

      return user;
    });

    const { token, expiresAt } = await createSession(db, result.id, env.SESSION_SECRET);
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: "Lax",
      path: "/",
      expires: expiresAt,
    });

    return c.json({ data: { userId: result.id, email: body.email } }, 201);
  });

  app.post("/login", zValidator("json", loginSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const env = c.get("env");
    assertWithinRateLimit(`login:${body.email}`, 20, 15 * 60 * 1000);

    const rows = await db
      .select({
        id: schema.users.id,
        passwordHash: schema.users.passwordHash,
        accountStatus: schema.users.accountStatus,
      })
      .from(schema.users)
      .where(eq(schema.users.email, body.email))
      .limit(1);

    const user = rows[0];
    if (!user?.passwordHash) {
      throw new ApiError(401, "Invalid email or password", "invalid_credentials");
    }
    if (user.accountStatus !== "active") {
      throw new ApiError(403, "Account is not active", "account_inactive");
    }

    const ok = await verifyPassword(body.password, user.passwordHash);
    if (!ok) {
      throw new ApiError(401, "Invalid email or password", "invalid_credentials");
    }

    await db
      .update(schema.users)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.users.id, user.id));

    const { token, expiresAt } = await createSession(db, user.id, env.SESSION_SECRET);
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: "Lax",
      path: "/",
      expires: expiresAt,
    });

    return c.json({ data: { userId: user.id } });
  });

  app.post("/logout", async (c) => {
    const db = c.get("db");
    const env = c.get("env");
    const token = getCookie(c, SESSION_COOKIE);
    if (token) {
      await deleteSession(db, token, env.SESSION_SECRET);
    }
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ data: { ok: true } });
  });

  app.get("/me", requireAuth({ allowPatient: true }), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        accountType: schema.users.accountType,
        accountStatus: schema.users.accountStatus,
        emailVerifiedAt: schema.users.emailVerifiedAt,
        firstName: schema.persons.firstName,
        middleName: schema.persons.middleName,
        lastName: schema.persons.lastName,
        dateOfBirth: schema.persons.dateOfBirth,
        gender: schema.persons.gender,
        doctorProfileId: schema.doctorProfiles.id,
        licenseNumber: schema.doctorProfiles.licenseNumber,
      })
      .from(schema.users)
      .innerJoin(schema.persons, eq(schema.persons.id, schema.users.personId))
      .leftJoin(schema.doctorProfiles, eq(schema.doctorProfiles.userId, schema.users.id))
      .where(eq(schema.users.id, userId))
      .limit(1);

    const me = rows[0];
    if (!me) {
      throw new ApiError(404, "User not found", "not_found");
    }

    const practiceIds = await listAccessiblePracticeIds(db, userId);

    const staffMemberships = await db
      .select({
        id: schema.practiceStaffMemberships.id,
        practiceId: schema.practiceStaffMemberships.practiceId,
        roles: schema.practiceStaffMemberships.roles,
        status: schema.practiceStaffMemberships.status,
      })
      .from(schema.practiceStaffMemberships)
      .where(
        and(
          eq(schema.practiceStaffMemberships.userId, userId),
          eq(schema.practiceStaffMemberships.status, "active"),
        ),
      );

    return c.json({
      data: {
        user: {
          id: me.id,
          email: me.email,
          accountType: me.doctorProfileId ? "doctor" : me.accountType,
          accountStatus: me.accountStatus,
          emailVerifiedAt: me.emailVerifiedAt,
          person: {
            firstName: me.firstName,
            middleName: me.middleName,
            lastName: me.lastName,
            dateOfBirth: me.dateOfBirth,
            gender: me.gender,
          },
          doctorProfile: me.doctorProfileId
            ? {
                id: me.doctorProfileId,
                licenseNumber: me.licenseNumber,
              }
            : null,
        },
        practiceIds,
        staffMemberships,
      },
    });
  });

  app.post("/doctor-profile", requireAuth(), zValidator("json", doctorOnboardingSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const existing = await db
      .select({ id: schema.doctorProfiles.id })
      .from(schema.doctorProfiles)
      .where(eq(schema.doctorProfiles.userId, userId))
      .limit(1);
    if (existing.length > 0) {
      throw new ApiError(409, "Doctor profile already exists", "doctor_exists");
    }

    const [profile] = await db
      .insert(schema.doctorProfiles)
      .values({
        userId,
        licenseNumber: body.licenseNumber,
        professionalTitle: body.professionalTitle,
        profileStatus: "verified",
      })
      .returning();

    await db
      .update(schema.users)
      .set({ accountType: "doctor", updatedAt: new Date() })
      .where(eq(schema.users.id, userId));

    await writeAudit(db, {
      actorUserId: userId,
      entityType: "doctor_profile",
      entityId: profile.id,
      action: "created",
      newValues: { licenseNumber: body.licenseNumber },
    });

    return c.json({ data: { doctorProfileId: profile.id } }, 201);
  });

  app.get("/session-check", async (c) => {
    const db = c.get("db");
    const env = c.get("env");
    const token = getCookie(c, SESSION_COOKIE);
    const userId = await resolveSessionUserId(db, token, env.SESSION_SECRET);
    return c.json({ data: { authenticated: Boolean(userId) } });
  });

  return app;
}