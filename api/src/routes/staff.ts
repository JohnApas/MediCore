import { zValidator } from "@hono/zod-validator";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { ApiError } from "../lib/errors.js";
import { assertPracticeAccess } from "../lib/permissions.js";
import { generateToken, hashToken } from "../lib/tokens.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { PRACTICE_STAFF_ROLE_SET, PRACTICE_STAFF_ROLE_VALUES } from "../lib/practice-staff-roles.js";

const inviteSchema = z.object({
  email: z.string().email().toLowerCase(),
  intendedRole: z.enum(PRACTICE_STAFF_ROLE_VALUES),
});

const acceptInviteSchema = z.object({
  token: z.string().min(16),
});

const patchMembershipSchema = z.object({
  role: z.enum(PRACTICE_STAFF_ROLE_VALUES).optional(),
  status: z.enum(["active", "suspended", "revoked"]).optional(),
});

type Db = NodePgDatabase<typeof schema>;

type OpenInvite = typeof schema.practiceInvitations.$inferSelect;

function assertOpenInvite(invite: OpenInvite | undefined): OpenInvite {
  if (!invite || invite.revokedAt || invite.acceptedAt) {
    throw new ApiError(400, "Invitation is invalid or already used", "invalid_invite");
  }
  if (invite.expiresAt < new Date()) {
    throw new ApiError(400, "Invitation has expired", "invite_expired");
  }
  return invite;
}

async function acceptInviteAsUser(db: Db, userId: string, invite: OpenInvite) {
  const userRows = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  const userEmail = userRows[0]?.email?.toLowerCase();
  if (userEmail !== invite.email.toLowerCase()) {
    throw new ApiError(403, "This invitation was sent to a different email address", "email_mismatch");
  }

  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(schema.practiceStaffMemberships)
      .where(
        and(
          eq(schema.practiceStaffMemberships.practiceId, invite.practiceId),
          eq(schema.practiceStaffMemberships.userId, userId),
        ),
      )
      .limit(1);

    let row = existing[0];
    if (row) {
      const [updated] = await tx
        .update(schema.practiceStaffMemberships)
        .set({
          role: invite.intendedRole,
          status: "active",
          acceptedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.practiceStaffMemberships.id, row.id))
        .returning();
      row = updated;
    } else {
      const [created] = await tx
        .insert(schema.practiceStaffMemberships)
        .values({
          practiceId: invite.practiceId,
          userId,
          role: invite.intendedRole,
          status: "active",
          invitedByUserId: invite.invitedByUserId,
          acceptedAt: new Date(),
        })
        .returning();
      row = created;
    }

    await tx
      .update(schema.practiceInvitations)
      .set({ acceptedAt: new Date() })
      .where(eq(schema.practiceInvitations.id, invite.id));

    await writeAudit(tx, {
      actorUserId: userId,
      practiceId: invite.practiceId,
      entityType: "practice_staff_membership",
      entityId: row.id,
      action: "created",
      newValues: { role: row.role, status: row.status },
    });

    return row;
  });
}

export function staffRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/practices/:practiceId/staff", async (c) => {
    const practiceId = c.req.param("practiceId");
    const db = c.get("db");
    const userId = c.get("userId");
    await assertPracticeAccess(db, userId, practiceId);

    const rows = await db
      .select({
        id: schema.practiceStaffMemberships.id,
        userId: schema.practiceStaffMemberships.userId,
        role: schema.practiceStaffMemberships.role,
        status: schema.practiceStaffMemberships.status,
        acceptedAt: schema.practiceStaffMemberships.acceptedAt,
        email: schema.users.email,
        firstName: schema.persons.firstName,
        lastName: schema.persons.lastName,
      })
      .from(schema.practiceStaffMemberships)
      .innerJoin(schema.users, eq(schema.users.id, schema.practiceStaffMemberships.userId))
      .innerJoin(schema.persons, eq(schema.persons.id, schema.users.personId))
      .where(eq(schema.practiceStaffMemberships.practiceId, practiceId));

    return c.json({ data: { staff: rows } });
  });

  app.post("/practices/:practiceId/invitations", zValidator("json", inviteSchema), async (c) => {
    const practiceId = c.req.param("practiceId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");
    const env = c.get("env");

    const access = await assertPracticeAccess(db, userId, practiceId);
    if (!access.asDoctor) {
      throw new ApiError(403, "Only doctors can invite staff", "forbidden");
    }

    const rawToken = generateToken();
    const tokenHash = hashToken(rawToken, env.SESSION_SECRET);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const [invitation] = await db
      .insert(schema.practiceInvitations)
      .values({
        practiceId,
        email: body.email,
        intendedRole: body.intendedRole,
        tokenHash,
        invitedByUserId: userId,
        expiresAt,
      })
      .returning();

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      entityType: "practice_invitation",
      entityId: invitation.id,
      action: "created",
      newValues: { email: body.email, role: body.intendedRole },
    });

    return c.json(
      {
        data: {
          invitationId: invitation.id,
          expiresAt: invitation.expiresAt,
        },
      },
      201,
    );
  });

  app.get("/practices/:practiceId/invitations", async (c) => {
    const practiceId = c.req.param("practiceId");
    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);
    if (!access.asDoctor) {
      throw new ApiError(403, "Only doctors can view invitations", "forbidden");
    }

    const invitations = await db
      .select({
        id: schema.practiceInvitations.id,
        email: schema.practiceInvitations.email,
        intendedRole: schema.practiceInvitations.intendedRole,
        expiresAt: schema.practiceInvitations.expiresAt,
        createdAt: schema.practiceInvitations.createdAt,
      })
      .from(schema.practiceInvitations)
      .where(
        and(
          eq(schema.practiceInvitations.practiceId, practiceId),
          isNull(schema.practiceInvitations.acceptedAt),
          isNull(schema.practiceInvitations.revokedAt),
        ),
      );

    return c.json({ data: { invitations } });
  });

  app.post("/practices/:practiceId/invitations/:invitationId/resend", async (c) => {
    const practiceId = c.req.param("practiceId");
    const invitationId = c.req.param("invitationId");
    const db = c.get("db");
    const userId = c.get("userId");
    const env = c.get("env");
    const access = await assertPracticeAccess(db, userId, practiceId);
    if (!access.asDoctor) {
      throw new ApiError(403, "Only doctors can resend invitations", "forbidden");
    }

    const rows = await db
      .select()
      .from(schema.practiceInvitations)
      .where(
        and(
          eq(schema.practiceInvitations.id, invitationId),
          eq(schema.practiceInvitations.practiceId, practiceId),
        ),
      )
      .limit(1);
    const invite = rows[0];
    if (!invite || invite.acceptedAt || invite.revokedAt) {
      throw new ApiError(404, "Open invitation not found", "not_found");
    }

    const rawToken = generateToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db
      .update(schema.practiceInvitations)
      .set({
        tokenHash: hashToken(rawToken, env.SESSION_SECRET),
        expiresAt,
      })
      .where(eq(schema.practiceInvitations.id, invite.id));

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      entityType: "practice_invitation",
      entityId: invite.id,
      action: "resent",
      newValues: { email: invite.email, role: invite.intendedRole },
    });

    return c.json({
      data: {
        invitationId: invite.id,
        expiresAt,
      },
    });
  });

  app.get("/invitations/mine", async (c) => {
    const db = c.get("db");
    const userId = c.get("userId");

    const userRows = await db
      .select({ email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    const email = userRows[0]?.email?.toLowerCase();
    if (!email) {
      throw new ApiError(404, "User not found", "not_found");
    }

    const now = new Date();
    const invitations = await db
      .select({
        id: schema.practiceInvitations.id,
        practiceId: schema.practiceInvitations.practiceId,
        practiceName: schema.practices.name,
        intendedRole: schema.practiceInvitations.intendedRole,
        expiresAt: schema.practiceInvitations.expiresAt,
        createdAt: schema.practiceInvitations.createdAt,
        invitedByFirstName: schema.persons.firstName,
        invitedByLastName: schema.persons.lastName,
      })
      .from(schema.practiceInvitations)
      .innerJoin(schema.practices, eq(schema.practices.id, schema.practiceInvitations.practiceId))
      .innerJoin(schema.users, eq(schema.users.id, schema.practiceInvitations.invitedByUserId))
      .innerJoin(schema.persons, eq(schema.persons.id, schema.users.personId))
      .where(
        and(
          eq(schema.practiceInvitations.email, email),
          isNull(schema.practiceInvitations.acceptedAt),
          isNull(schema.practiceInvitations.revokedAt),
          gt(schema.practiceInvitations.expiresAt, now),
        ),
      );

    return c.json({ data: { invitations } });
  });

  app.post("/invitations/:invitationId/accept", async (c) => {
    const invitationId = c.req.param("invitationId");
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select()
      .from(schema.practiceInvitations)
      .where(eq(schema.practiceInvitations.id, invitationId))
      .limit(1);
    const invite = assertOpenInvite(rows[0]);
    const membership = await acceptInviteAsUser(db, userId, invite);

    return c.json({ data: { membership, practiceId: invite.practiceId } });
  });

  app.post("/invitations/:invitationId/decline", async (c) => {
    const invitationId = c.req.param("invitationId");
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select()
      .from(schema.practiceInvitations)
      .where(eq(schema.practiceInvitations.id, invitationId))
      .limit(1);
    const invite = assertOpenInvite(rows[0]);

    const userRows = await db
      .select({ email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    const userEmail = userRows[0]?.email?.toLowerCase();
    if (userEmail !== invite.email.toLowerCase()) {
      throw new ApiError(403, "This invitation was sent to a different email address", "email_mismatch");
    }

    await db
      .update(schema.practiceInvitations)
      .set({ revokedAt: new Date() })
      .where(eq(schema.practiceInvitations.id, invite.id));

    await writeAudit(db, {
      actorUserId: userId,
      practiceId: invite.practiceId,
      entityType: "practice_invitation",
      entityId: invite.id,
      action: "declined",
      newValues: { email: invite.email, role: invite.intendedRole },
    });

    return c.json({ data: { ok: true } });
  });

  app.post("/invitations/accept", zValidator("json", acceptInviteSchema), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");
    const env = c.get("env");

    const tokenHash = hashToken(body.token, env.SESSION_SECRET);
    const invites = await db
      .select()
      .from(schema.practiceInvitations)
      .where(eq(schema.practiceInvitations.tokenHash, tokenHash))
      .limit(1);
    const invite = invites[0];
    if (!invite || invite.revokedAt || invite.acceptedAt) {
      throw new ApiError(400, "Invitation is invalid or already used", "invalid_invite");
    }
    if (invite.expiresAt < new Date()) {
      throw new ApiError(400, "Invitation has expired", "invite_expired");
    }

    const userRows = await db
      .select({ email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    const userEmail = userRows[0]?.email?.toLowerCase();
    if (userEmail !== invite.email.toLowerCase()) {
      throw new ApiError(403, "This invitation was sent to a different email address", "email_mismatch");
    }

    const membership = await acceptInviteAsUser(db, userId, invite);

    return c.json({ data: { membership, practiceId: invite.practiceId } });
  });

  app.patch("/staff-memberships/:membershipId", zValidator("json", patchMembershipSchema), async (c) => {
    const membershipId = c.req.param("membershipId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const rows = await db
      .select()
      .from(schema.practiceStaffMemberships)
      .where(eq(schema.practiceStaffMemberships.id, membershipId))
      .limit(1);
    const before = rows[0];
    if (!before) {
      throw new ApiError(404, "Membership not found", "not_found");
    }

    const access = await assertPracticeAccess(db, userId, before.practiceId);
    if (!access.asDoctor) {
      throw new ApiError(403, "Only doctors can change staff memberships", "forbidden");
    }

    if (body.role && !PRACTICE_STAFF_ROLE_SET.has(body.role)) {
      throw new ApiError(400, "Invalid staff role", "validation");
    }

    const [updated] = await db
      .update(schema.practiceStaffMemberships)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(schema.practiceStaffMemberships.id, membershipId))
      .returning();

    await writeAudit(db, {
      actorUserId: userId,
      practiceId: before.practiceId,
      entityType: "practice_staff_membership",
      entityId: membershipId,
      action: "updated",
      oldValues: { role: before.role, status: before.status },
      newValues: body,
    });

    return c.json({ data: { membership: updated } });
  });

  return app;
}