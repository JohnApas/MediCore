import { and, eq, or } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";
import { ApiError } from "./errors.js";
import type { PracticeStaffRole } from "./practice-staff-roles.js";

export type PracticeAccess = {
  practiceId: string;
  asDoctor: boolean;
  asStaff: boolean;
  /** Roles on the active staff membership; empty when the user is not staff here. */
  staffRoles: string[];
  doctorProfileId?: string;
  practiceActive: boolean;
};

export async function assertPracticeAccess(
  db: PostgresJsDatabase<typeof schema>,
  userId: string,
  practiceId: string,
): Promise<PracticeAccess> {
  const doctorRows = await db
    .select({
      doctorId: schema.doctorProfiles.id,
    })
    .from(schema.doctorProfiles)
    .innerJoin(schema.users, eq(schema.users.id, schema.doctorProfiles.userId))
    .innerJoin(
      schema.practiceDoctors,
      and(
        eq(schema.practiceDoctors.doctorId, schema.doctorProfiles.id),
        eq(schema.practiceDoctors.practiceId, practiceId),
        eq(schema.practiceDoctors.status, "active"),
      ),
    )
    .where(eq(schema.users.id, userId))
    .limit(1);

  const staffRows = await db
    .select({
      roles: schema.practiceStaffMemberships.roles,
    })
    .from(schema.practiceStaffMemberships)
    .where(
      and(
        eq(schema.practiceStaffMemberships.practiceId, practiceId),
        eq(schema.practiceStaffMemberships.userId, userId),
        eq(schema.practiceStaffMemberships.status, "active"),
      ),
    )
    .limit(1);

  const asDoctor = doctorRows.length > 0;
  const asStaff = staffRows.length > 0;

  if (!asDoctor && !asStaff) {
    const suspendedIds = await listSuspendedStaffPracticeIds(db, userId);
    if (suspendedIds.includes(practiceId)) {
      throw new ApiError(
        403,
        "Your access to this practice is suspended. A doctor must reactivate you before you can view or work with its patients.",
        "staff_suspended",
      );
    }
    throw new ApiError(403, "You do not have access to this practice", "practice_forbidden");
  }

  const practiceRows = await db
    .select({ status: schema.practices.status })
    .from(schema.practices)
    .where(eq(schema.practices.id, practiceId))
    .limit(1);

  return {
    practiceId,
    asDoctor,
    asStaff,
    staffRoles: staffRows[0]?.roles ?? [],
    doctorProfileId: doctorRows[0]?.doctorId,
    practiceActive: practiceRows[0]?.status !== "inactive",
  };
}

/** Staff of an inactive practice keep read access but cannot change anything. Doctors are unaffected. */
export function canMakePracticeChanges(access: PracticeAccess): boolean {
  return access.asDoctor || access.practiceActive;
}

export function assertCanMakePracticeChanges(access: PracticeAccess): void {
  if (!canMakePracticeChanges(access)) {
    throw new ApiError(
      403,
      "This practice is inactive. Staff can view records but cannot make changes.",
      "practice_inactive",
    );
  }
}

export async function listAccessiblePracticeIds(
  db: PostgresJsDatabase<typeof schema>,
  userId: string,
): Promise<string[]> {
  const doctorPracticeIds = await db
    .select({ practiceId: schema.practiceDoctors.practiceId })
    .from(schema.practiceDoctors)
    .innerJoin(schema.doctorProfiles, eq(schema.doctorProfiles.id, schema.practiceDoctors.doctorId))
    .where(
      and(eq(schema.doctorProfiles.userId, userId), eq(schema.practiceDoctors.status, "active")),
    );

  const staffPracticeIds = await db
    .select({ practiceId: schema.practiceStaffMemberships.practiceId })
    .from(schema.practiceStaffMemberships)
    .where(
      and(
        eq(schema.practiceStaffMemberships.userId, userId),
        eq(schema.practiceStaffMemberships.status, "active"),
      ),
    );

  const ids = new Set<string>();
  for (const r of doctorPracticeIds) ids.add(r.practiceId);
  for (const r of staffPracticeIds) ids.add(r.practiceId);
  return [...ids];
}

/** Practices where the user's staff membership is suspended: listed for them, but every practice-scoped route refuses access. */
export async function listSuspendedStaffPracticeIds(
  db: PostgresJsDatabase<typeof schema>,
  userId: string,
): Promise<string[]> {
  const rows = await db
    .select({ practiceId: schema.practiceStaffMemberships.practiceId })
    .from(schema.practiceStaffMemberships)
    .where(
      and(
        eq(schema.practiceStaffMemberships.userId, userId),
        eq(schema.practiceStaffMemberships.status, "suspended"),
      ),
    );
  return rows.map((r) => r.practiceId);
}

export async function canViewPatientInPractice(
  db: PostgresJsDatabase<typeof schema>,
  access: PracticeAccess,
  patientId: string,
): Promise<boolean> {
  if (access.asStaff) {
    const rel = await db
      .select({ id: schema.doctorPatientRelationships.id })
      .from(schema.doctorPatientRelationships)
      .where(
        and(
          eq(schema.doctorPatientRelationships.practiceId, access.practiceId),
          eq(schema.doctorPatientRelationships.patientId, patientId),
          eq(schema.doctorPatientRelationships.status, "active"),
        ),
      )
      .limit(1);
    return rel.length > 0;
  }

  if (access.asDoctor && access.doctorProfileId) {
    const rel = await db
      .select({ id: schema.doctorPatientRelationships.id })
      .from(schema.doctorPatientRelationships)
      .where(
        and(
          eq(schema.doctorPatientRelationships.practiceId, access.practiceId),
          eq(schema.doctorPatientRelationships.patientId, patientId),
          eq(schema.doctorPatientRelationships.doctorId, access.doctorProfileId),
          or(
            eq(schema.doctorPatientRelationships.status, "active"),
            eq(schema.doctorPatientRelationships.status, "pending"),
          ),
        ),
      )
      .limit(1);
    return rel.length > 0;
  }

  return false;
}

/** True when the user is active staff here and holds at least one of `allowed`. */
export function hasAnyStaffRole(
  access: PracticeAccess,
  allowed: readonly PracticeStaffRole[],
): boolean {
  if (!access.asStaff) return false;
  return access.staffRoles.some((role) => (allowed as readonly string[]).includes(role));
}

export function canProposeDemographicChanges(access: PracticeAccess): boolean {
  if (access.asDoctor) return true;
  return hasAnyStaffRole(access, ["secretary", "nurse", "encoder"]);
}

/**
 * Doctors apply demographic changes without approval only through their own
 * `active` link to the patient in this practice. A pending link is not enough.
 */
export async function canEditDemographicsDirectly(
  db: PostgresJsDatabase<typeof schema>,
  access: PracticeAccess,
  patientId: string,
): Promise<boolean> {
  if (!access.asDoctor || !access.doctorProfileId) return false;
  const rel = await db
    .select({ id: schema.doctorPatientRelationships.id })
    .from(schema.doctorPatientRelationships)
    .where(
      and(
        eq(schema.doctorPatientRelationships.practiceId, access.practiceId),
        eq(schema.doctorPatientRelationships.patientId, patientId),
        eq(schema.doctorPatientRelationships.doctorId, access.doctorProfileId),
        eq(schema.doctorPatientRelationships.status, "active"),
      ),
    )
    .limit(1);
  return rel.length > 0;
}

export type DemographicsEditMode = "direct" | "draft" | "none";

/** Which demographics edit path the caller gets for a patient they can already view. */
export async function resolveDemographicsEditMode(
  db: PostgresJsDatabase<typeof schema>,
  access: PracticeAccess,
  patientId: string,
): Promise<DemographicsEditMode> {
  if (await canEditDemographicsDirectly(db, access, patientId)) return "direct";
  if (canProposeDemographicChanges(access) && canMakePracticeChanges(access)) return "draft";
  return "none";
}

export async function assertDoctorProfileForUser(
  db: PostgresJsDatabase<typeof schema>,
  userId: string,
): Promise<string> {
  const rows = await db
    .select({ id: schema.doctorProfiles.id })
    .from(schema.doctorProfiles)
    .where(eq(schema.doctorProfiles.userId, userId))
    .limit(1);
  const profile = rows[0];
  if (!profile) {
    throw new ApiError(403, "Doctor profile required", "doctor_required");
  }
  return profile.id;
}

/** Doctor-only clinical data (medical history, clinical records). Staff never passes. */
export async function assertDoctorOnlyPatientAccess(
  db: PostgresJsDatabase<typeof schema>,
  userId: string,
  practiceId: string,
  patientId: string,
): Promise<PracticeAccess & { doctorProfileId: string }> {
  const access = await assertPracticeAccess(db, userId, practiceId);
  if (!access.asDoctor || !access.doctorProfileId) {
    throw new ApiError(
      403,
      "Medical history and clinical records are available to doctors only",
      "doctor_only",
    );
  }
  if (!(await canViewPatientInPractice(db, access, patientId))) {
    throw new ApiError(403, "No authorized doctor-patient relationship", "forbidden");
  }
  return { ...access, doctorProfileId: access.doctorProfileId };
}