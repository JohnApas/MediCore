import { and, asc, desc, eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";
import { ApiError } from "./errors.js";
import { GENDER_VALUES } from "./genders.js";
import { formatActorName } from "./practice-activity.js";

export const DEMOGRAPHIC_FIELDS = [
  "firstName",
  "middleName",
  "lastName",
  "suffix",
  "dateOfBirth",
  "gender",
  "mobileNumber",
  "email",
  "addressLine1",
  "cityMunicipality",
  "province",
  "countryCode",
] as const;

export type DemographicField = (typeof DEMOGRAPHIC_FIELDS)[number];
export type DemographicSnapshot = Record<DemographicField, string | null>;

const FIELD_SET = new Set<string>(DEMOGRAPHIC_FIELDS);

export const DEMOGRAPHIC_EDITOR_STAFF_ROLES = new Set(["secretary", "nurse", "encoder"]);

/**
 * Rejects unknown fields and invalid sex values. Sex may stay blank only while the
 * base snapshot has it blank, so older patients never force a guess but a recorded
 * value can't be cleared.
 */
export function assertAllowedDemographicPatch(
  patch: Record<string, unknown>,
  base?: Pick<DemographicSnapshot, "gender">,
) {
  for (const key of Object.keys(patch)) {
    if (!FIELD_SET.has(key)) {
      throw new ApiError(400, `Field "${key}" is not editable`, "field_not_allowed");
    }
  }
  if ("gender" in patch) {
    const value = patch.gender;
    const blank = value == null || value === "";
    if (blank) {
      if (base?.gender) {
        throw new ApiError(400, "Sex cannot be cleared once recorded", "validation");
      }
    } else if (!(GENDER_VALUES as readonly unknown[]).includes(value)) {
      throw new ApiError(400, "Sex must be male or female", "validation");
    }
  }
}

/** Blank strings become null so "" and a missing value compare as unchanged. */
export function normalizeDemographicPatch(
  patch: Record<string, string | null | undefined>,
): Partial<DemographicSnapshot> {
  const out: Record<string, string | null | undefined> = { ...patch };
  if (out.gender === "") out.gender = null;
  return out as Partial<DemographicSnapshot>;
}

export function versionRowToSnapshot(row: typeof schema.patientDemographicsVersions.$inferSelect): DemographicSnapshot {
  return {
    firstName: row.firstName,
    middleName: row.middleName ?? null,
    lastName: row.lastName,
    suffix: row.suffix ?? null,
    dateOfBirth: row.dateOfBirth ?? null,
    gender: row.gender ?? null,
    mobileNumber: row.mobileNumber ?? null,
    email: row.email ?? null,
    addressLine1: row.addressLine1 ?? null,
    cityMunicipality: row.cityMunicipality ?? null,
    province: row.province ?? null,
    countryCode: row.countryCode ?? "PH",
  };
}

export function mergeSnapshot(
  base: DemographicSnapshot,
  patch: Partial<DemographicSnapshot>,
): DemographicSnapshot {
  const next = { ...base };
  for (const field of DEMOGRAPHIC_FIELDS) {
    if (field in patch) {
      const value = patch[field];
      next[field] = value === undefined ? base[field] : value;
    }
  }
  return next;
}

export function buildChangeItems(
  before: DemographicSnapshot,
  after: DemographicSnapshot,
): Array<{ fieldName: string; oldValue: unknown; newValue: unknown }> {
  const items: Array<{ fieldName: string; oldValue: unknown; newValue: unknown }> = [];
  for (const field of DEMOGRAPHIC_FIELDS) {
    const oldV = before[field] ?? null;
    const newV = after[field] ?? null;
    if (oldV !== newV) {
      items.push({ fieldName: field, oldValue: oldV, newValue: newV });
    }
  }
  return items;
}

export type DemographicChange = { field: string; from: unknown; to: unknown };

/** Old and new value of each changed field, as stored in audit `new_values.changes`. */
export function toAuditChanges(
  items: Array<{ fieldName: string; oldValue: unknown; newValue: unknown }>,
): DemographicChange[] {
  return items.map((item) => ({ field: item.fieldName, from: item.oldValue ?? null, to: item.newValue ?? null }));
}

/** Audit `new_values` describing a change: field names, old and new values, and the requester's remarks. */
export function changeAuditValues(
  items: Array<{ fieldName: string; oldValue: unknown; newValue: unknown }>,
  remarks: string | null,
) {
  return {
    fieldCount: items.length,
    fields: items.map((item) => item.fieldName),
    changes: toAuditChanges(items),
    remarks,
  };
}

/** `changeAuditValues` for a stored request, read from its change items. */
export async function requestAuditValues(
  db: Pick<PostgresJsDatabase<typeof schema>, "select">,
  changeRequestId: string,
  remarks: string | null,
) {
  const items = await db
    .select({
      fieldName: schema.patientDemographicChangeItems.fieldName,
      oldValue: schema.patientDemographicChangeItems.oldValue,
      newValue: schema.patientDemographicChangeItems.newValue,
    })
    .from(schema.patientDemographicChangeItems)
    .where(eq(schema.patientDemographicChangeItems.changeRequestId, changeRequestId));
  return changeAuditValues(items, remarks);
}

export async function getCurrentDemographicsVersion(
  db: PostgresJsDatabase<typeof schema>,
  patientId: string,
) {
  const rows = await db
    .select({
      version: schema.patientDemographicsVersions,
      currentId: schema.patientProfiles.currentDemographicsVersionId,
    })
    .from(schema.patientProfiles)
    .innerJoin(
      schema.patientDemographicsVersions,
      eq(schema.patientProfiles.currentDemographicsVersionId, schema.patientDemographicsVersions.id),
    )
    .where(eq(schema.patientProfiles.id, patientId))
    .limit(1);

  const row = rows[0];
  if (!row?.version) {
    throw new ApiError(404, "No approved demographics for this patient", "no_demographics");
  }
  return row.version;
}

export type DemographicsApprover = { doctorId: string; displayName: string; isPrimary: boolean };

/**
 * Doctors a staff request in this practice can go to: active in the practice and
 * actively linked to the patient there, primary or not. Primary doctor first.
 */
export async function listEligibleApprovers(
  db: Pick<PostgresJsDatabase<typeof schema>, "select">,
  practiceId: string,
  patientId: string,
): Promise<DemographicsApprover[]> {
  const rows = await db
    .select({
      doctorId: schema.doctorPatientRelationships.doctorId,
      relationshipType: schema.doctorPatientRelationships.relationshipType,
      firstName: schema.persons.firstName,
      lastName: schema.persons.lastName,
    })
    .from(schema.doctorPatientRelationships)
    .innerJoin(
      schema.practiceDoctors,
      and(
        eq(schema.practiceDoctors.doctorId, schema.doctorPatientRelationships.doctorId),
        eq(schema.practiceDoctors.practiceId, practiceId),
        eq(schema.practiceDoctors.status, "active"),
      ),
    )
    .innerJoin(schema.doctorProfiles, eq(schema.doctorProfiles.id, schema.doctorPatientRelationships.doctorId))
    .innerJoin(schema.users, eq(schema.users.id, schema.doctorProfiles.userId))
    .innerJoin(schema.persons, eq(schema.persons.id, schema.users.personId))
    .where(
      and(
        eq(schema.doctorPatientRelationships.practiceId, practiceId),
        eq(schema.doctorPatientRelationships.patientId, patientId),
        eq(schema.doctorPatientRelationships.status, "active"),
      ),
    )
    .orderBy(
      desc(eq(schema.doctorPatientRelationships.relationshipType, "primary")),
      asc(schema.doctorPatientRelationships.createdAt),
    );

  const approvers = new Map<string, DemographicsApprover>();
  for (const row of rows) {
    const existing = approvers.get(row.doctorId);
    const isPrimary = row.relationshipType === "primary";
    if (existing) {
      existing.isPrimary ||= isPrimary;
      continue;
    }
    approvers.set(row.doctorId, {
      doctorId: row.doctorId,
      displayName: formatActorName(row.firstName, row.lastName, true),
      isPrimary,
    });
  }
  return [...approvers.values()];
}

/** Returns the approver's display name, or throws when the doctor can't take this request. */
export async function assertEligibleApprover(
  db: Pick<PostgresJsDatabase<typeof schema>, "select">,
  practiceId: string,
  patientId: string,
  doctorId: string,
): Promise<DemographicsApprover> {
  const approvers = await listEligibleApprovers(db, practiceId, patientId);
  if (approvers.length === 0) {
    throw new ApiError(400, "No doctor in this practice is linked to this patient", "no_approver");
  }
  const match = approvers.find((approver) => approver.doctorId === doctorId);
  if (!match) {
    throw new ApiError(
      400,
      "The approver must be a doctor in this practice who is linked to this patient",
      "invalid_approver",
    );
  }
  return match;
}

/**
 * Copies identity fields from an approved demographics version onto the patient's
 * `persons` row. The version table stays the history and source of truth; `persons`
 * is kept current so anything joining on it never shows superseded details.
 */
export async function syncPersonFromVersion(
  db: Pick<PostgresJsDatabase<typeof schema>, "select" | "update">,
  patientId: string,
  version: typeof schema.patientDemographicsVersions.$inferSelect,
) {
  const [patient] = await db
    .select({ personId: schema.patientProfiles.personId })
    .from(schema.patientProfiles)
    .where(eq(schema.patientProfiles.id, patientId))
    .limit(1);
  if (!patient) {
    throw new ApiError(404, "Patient not found", "not_found");
  }

  await db
    .update(schema.persons)
    .set({
      firstName: version.firstName,
      middleName: version.middleName,
      lastName: version.lastName,
      suffix: version.suffix,
      dateOfBirth: version.dateOfBirth,
      gender: version.gender,
      updatedAt: new Date(),
    })
    .where(eq(schema.persons.id, patient.personId));
}

/**
 * Makes `snapshot` the patient's current demographics: next version row, profile
 * pointer, and `persons` sync. Call inside the transaction that records the change.
 */
export async function applyDemographicsVersion(
  tx: Pick<PostgresJsDatabase<typeof schema>, "select" | "insert" | "update">,
  patientId: string,
  snapshot: DemographicSnapshot,
  approvedByUserId: string,
) {
  const maxVersion = await tx
    .select({ versionNumber: schema.patientDemographicsVersions.versionNumber })
    .from(schema.patientDemographicsVersions)
    .where(eq(schema.patientDemographicsVersions.patientId, patientId))
    .orderBy(desc(schema.patientDemographicsVersions.versionNumber))
    .limit(1);
  const nextVersion = (maxVersion[0]?.versionNumber ?? 0) + 1;

  const [version] = await tx
    .insert(schema.patientDemographicsVersions)
    .values(snapshotToVersionInsert(patientId, nextVersion, snapshot, approvedByUserId))
    .returning();

  await tx
    .update(schema.patientProfiles)
    .set({ currentDemographicsVersionId: version.id, updatedAt: new Date() })
    .where(eq(schema.patientProfiles.id, patientId));

  await syncPersonFromVersion(tx, patientId, version);
  return version;
}

export function snapshotToVersionInsert(
  patientId: string,
  versionNumber: number,
  snapshot: DemographicSnapshot,
  approvedByUserId: string,
) {
  if (!snapshot.firstName?.trim() || !snapshot.lastName?.trim()) {
    throw new ApiError(400, "First and last name are required in approved demographics", "validation");
  }

  return {
    patientId,
    versionNumber,
    firstName: snapshot.firstName.trim(),
    middleName: snapshot.middleName,
    lastName: snapshot.lastName.trim(),
    suffix: snapshot.suffix,
    dateOfBirth: snapshot.dateOfBirth,
    gender: snapshot.gender,
    mobileNumber: snapshot.mobileNumber,
    email: snapshot.email,
    addressLine1: snapshot.addressLine1,
    cityMunicipality: snapshot.cityMunicipality,
    province: snapshot.province,
    countryCode: snapshot.countryCode ?? "PH",
    approvedByUserId,
    approvedAt: new Date(),
  };
}