import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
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
  deleteProfilePhotoFile,
  mimeForProfilePhotoPath,
  readProfilePhotoUpload,
  resolveProfilePhotoFile,
  saveProfilePhoto,
} from "../lib/profile-photo.js";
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

const optionalLicenseSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(3).max(64).optional(),
);

const optionalMiddleNameSchema = z
  .union([z.string().max(120), z.null()])
  .optional()
  .transform((value) => {
    if (value == null) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  });

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(10),
  firstName: z.string().trim().min(1).max(120),
  middleName: optionalMiddleNameSchema,
  lastName: z.string().trim().min(1).max(120),
  dateOfBirth: dateOfBirthSchema,
  gender: z.enum(GENDER_VALUES),
  accountType: z.enum(REGISTRATION_ACCOUNT_TYPE_VALUES),
  licenseNumber: optionalLicenseSchema,
});

const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(120),
  middleName: optionalMiddleNameSchema,
  lastName: z.string().trim().min(1).max(120),
  dateOfBirth: dateOfBirthSchema,
  gender: z.enum(GENDER_VALUES),
  licenseNumber: optionalLicenseSchema,
});

function profileAuditValues(input: {
  firstName: string;
  middleName: string | null;
  lastName: string;
  dateOfBirth: string | null;
  gender: string | null;
  licenseNumber: string | null;
}) {
  return {
    firstName: input.firstName,
    middleName: input.middleName,
    lastName: input.lastName,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    licenseNumber: input.licenseNumber,
  };
}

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
          licenseNumber: body.accountType === "staff" ? (body.licenseNumber ?? null) : null,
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
        staffLicenseNumber: schema.users.licenseNumber,
        profilePhotoPath: schema.users.profilePhotoPath,
        userUpdatedAt: schema.users.updatedAt,
        firstName: schema.persons.firstName,
        middleName: schema.persons.middleName,
        lastName: schema.persons.lastName,
        dateOfBirth: schema.persons.dateOfBirth,
        gender: schema.persons.gender,
        doctorProfileId: schema.doctorProfiles.id,
        doctorLicenseNumber: schema.doctorProfiles.licenseNumber,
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
          licenseNumber: me.doctorProfileId ? null : me.staffLicenseNumber,
          hasProfilePhoto: Boolean(me.profilePhotoPath),
          profilePhotoVersion: me.profilePhotoPath
            ? (me.userUpdatedAt instanceof Date ? me.userUpdatedAt : new Date(me.userUpdatedAt)).toISOString()
            : null,
          doctorProfile: me.doctorProfileId
            ? {
                id: me.doctorProfileId,
                licenseNumber: me.doctorLicenseNumber,
              }
            : null,
        },
        practiceIds,
        staffMemberships,
      },
    });
  });

  app.patch("/me", requireAuth(), zValidator("json", profileUpdateSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select({
        personId: schema.users.personId,
        accountType: schema.users.accountType,
        staffLicenseNumber: schema.users.licenseNumber,
        firstName: schema.persons.firstName,
        middleName: schema.persons.middleName,
        lastName: schema.persons.lastName,
        dateOfBirth: schema.persons.dateOfBirth,
        gender: schema.persons.gender,
        doctorProfileId: schema.doctorProfiles.id,
        doctorLicenseNumber: schema.doctorProfiles.licenseNumber,
      })
      .from(schema.users)
      .innerJoin(schema.persons, eq(schema.persons.id, schema.users.personId))
      .leftJoin(schema.doctorProfiles, eq(schema.doctorProfiles.userId, schema.users.id))
      .where(eq(schema.users.id, userId))
      .limit(1);

    const current = rows[0];
    if (!current) {
      throw new ApiError(404, "User not found", "not_found");
    }

    const isDoctor = Boolean(current.doctorProfileId);
    if (isDoctor && !body.licenseNumber) {
      throw new ApiError(400, "License number is required for doctors", "validation");
    }

    const doctorLicense = body.licenseNumber;
    const nextLicense: string | null = isDoctor ? (doctorLicense ?? null) : (body.licenseNumber ?? null);
    const oldLicense = isDoctor ? current.doctorLicenseNumber : current.staffLicenseNumber;
    const now = new Date();
    const oldValues = profileAuditValues({
      firstName: current.firstName,
      middleName: current.middleName,
      lastName: current.lastName,
      dateOfBirth: current.dateOfBirth,
      gender: current.gender,
      licenseNumber: oldLicense,
    });
    const newValues = profileAuditValues({
      firstName: body.firstName,
      middleName: body.middleName,
      lastName: body.lastName,
      dateOfBirth: body.dateOfBirth,
      gender: body.gender,
      licenseNumber: nextLicense,
    });
    const unchanged = (Object.keys(oldValues) as Array<keyof typeof oldValues>).every(
      (key) => oldValues[key] === newValues[key],
    );
    if (unchanged) {
      return c.json({ data: { ok: true } });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(schema.persons)
        .set({
          firstName: body.firstName,
          middleName: body.middleName,
          lastName: body.lastName,
          dateOfBirth: body.dateOfBirth,
          gender: body.gender,
          updatedAt: now,
        })
        .where(eq(schema.persons.id, current.personId));

      if (isDoctor && current.doctorProfileId && doctorLicense) {
        await tx
          .update(schema.doctorProfiles)
          .set({ licenseNumber: doctorLicense, updatedAt: now })
          .where(eq(schema.doctorProfiles.id, current.doctorProfileId));
      } else {
        await tx
          .update(schema.users)
          .set({ licenseNumber: nextLicense, updatedAt: now })
          .where(eq(schema.users.id, userId));
      }

      await writeAudit(tx, {
        actorUserId: userId,
        entityType: "user",
        entityId: userId,
        action: "updated",
        oldValues,
        newValues,
      });
    });

    return c.json({ data: { ok: true } });
  });

  app.post("/me/photo", requireAuth(), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const body = await c.req.parseBody();
    const { bytes, type } = await readProfilePhotoUpload(body.photo);

    const rows = await db
      .select({ profilePhotoPath: schema.users.profilePhotoPath })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    const current = rows[0];
    if (!current) {
      throw new ApiError(404, "User not found", "not_found");
    }

    const relativePath = await saveProfilePhoto(userId, bytes, type);
    if (current.profilePhotoPath && current.profilePhotoPath !== relativePath) {
      await deleteProfilePhotoFile(current.profilePhotoPath);
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(schema.users)
        .set({ profilePhotoPath: relativePath, updatedAt: now })
        .where(eq(schema.users.id, userId));
      await writeAudit(tx, {
        actorUserId: userId,
        entityType: "user",
        entityId: userId,
        action: "updated",
        oldValues: { profilePhoto: current.profilePhotoPath ? "present" : null },
        newValues: { profilePhoto: "updated" },
      });
    });

    return c.json({
      data: { hasProfilePhoto: true, profilePhotoVersion: now.toISOString() },
    });
  });

  app.get("/me/photo", requireAuth(), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const rows = await db
      .select({ profilePhotoPath: schema.users.profilePhotoPath })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    const relativePath = rows[0]?.profilePhotoPath;
    if (!relativePath) {
      throw new ApiError(404, "Profile photo not found", "not_found");
    }

    try {
      const bytes = await readFile(resolveProfilePhotoFile(relativePath));
      return c.body(bytes, 200, {
        "Content-Type": mimeForProfilePhotoPath(relativePath),
        "Cache-Control": "private, no-cache",
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new ApiError(404, "Profile photo not found", "not_found");
      }
      throw error;
    }
  });

  app.delete("/me/photo", requireAuth(), async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");
    const rows = await db
      .select({ profilePhotoPath: schema.users.profilePhotoPath })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    const current = rows[0];
    if (!current) {
      throw new ApiError(404, "User not found", "not_found");
    }
    if (!current.profilePhotoPath) {
      throw new ApiError(404, "Profile photo not found", "not_found");
    }

    await deleteProfilePhotoFile(current.profilePhotoPath);
    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(schema.users)
        .set({ profilePhotoPath: null, updatedAt: now })
        .where(eq(schema.users.id, userId));
      await writeAudit(tx, {
        actorUserId: userId,
        entityType: "user",
        entityId: userId,
        action: "updated",
        oldValues: { profilePhoto: "present" },
        newValues: { profilePhoto: null },
      });
    });

    return c.json({ data: { hasProfilePhoto: false, profilePhotoVersion: null } });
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