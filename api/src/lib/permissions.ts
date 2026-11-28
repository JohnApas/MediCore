import { and, eq, or } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";
import { ApiError } from "./errors.js";

export type PracticeAccess = {
  practiceId: string;
  asDoctor: boolean;
  asStaff: boolean;
  staffRole?: string;
  doctorProfileId?: string;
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
      role: schema.practiceStaffMemberships.role,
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
    throw new ApiError(403, "You do not have access to this practice", "practice_forbidden");
  }

  return {
    practiceId,
    asDoctor,
    asStaff,
    staffRole: staffRows[0]?.role,
    doctorProfileId: doctorRows[0]?.doctorId,
  };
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

export function canProposeDemographicChanges(access: PracticeAccess): boolean {
  if (access.asDoctor) return true;
  if (access.asStaff && access.staffRole) {
    return (
      access.staffRole === "secretary" ||
      access.staffRole === "nurse" ||
      access.staffRole === "encoder"
    );
  }
  return false;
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