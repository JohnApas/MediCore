import { and, asc, eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";
import { ApiError } from "./errors.js";

export const DEMOGRAPHIC_FIELDS = [
  "firstName",
  "middleName",
  "lastName",
  "suffix",
  "dateOfBirth",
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

export function assertAllowedDemographicPatch(patch: Record<string, unknown>) {
  for (const key of Object.keys(patch)) {
    if (!FIELD_SET.has(key)) {
      throw new ApiError(400, `Field "${key}" is not editable`, "field_not_allowed");
    }
  }
}

export function versionRowToSnapshot(row: typeof schema.patientDemographicsVersions.$inferSelect): DemographicSnapshot {
  return {
    firstName: row.firstName,
    middleName: row.middleName ?? null,
    lastName: row.lastName,
    suffix: row.suffix ?? null,
    dateOfBirth: row.dateOfBirth ?? null,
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

/** Field names a change request touches, for audit summaries. */
export async function changedFieldNames(
  db: Pick<PostgresJsDatabase<typeof schema>, "select">,
  changeRequestId: string,
): Promise<string[]> {
  const rows = await db
    .select({ fieldName: schema.patientDemographicChangeItems.fieldName })
    .from(schema.patientDemographicChangeItems)
    .where(eq(schema.patientDemographicChangeItems.changeRequestId, changeRequestId));
  return rows.map((row) => row.fieldName);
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

export async function resolveApproverDoctorId(
  db: PostgresJsDatabase<typeof schema>,
  practiceId: string,
  patientId: string,
): Promise<string> {
  const primary = await db
    .select({ doctorId: schema.doctorPatientRelationships.doctorId })
    .from(schema.doctorPatientRelationships)
    .where(
      and(
        eq(schema.doctorPatientRelationships.practiceId, practiceId),
        eq(schema.doctorPatientRelationships.patientId, patientId),
        eq(schema.doctorPatientRelationships.status, "active"),
        eq(schema.doctorPatientRelationships.relationshipType, "primary"),
      ),
    )
    .limit(1);

  if (primary[0]) return primary[0].doctorId;

  const anyDoctor = await db
    .select({ doctorId: schema.doctorPatientRelationships.doctorId })
    .from(schema.doctorPatientRelationships)
    .where(
      and(
        eq(schema.doctorPatientRelationships.practiceId, practiceId),
        eq(schema.doctorPatientRelationships.patientId, patientId),
        eq(schema.doctorPatientRelationships.status, "active"),
      ),
    )
    .orderBy(asc(schema.doctorPatientRelationships.createdAt))
    .limit(1);

  if (!anyDoctor[0]) {
    throw new ApiError(400, "No active doctor relationship to assign an approver", "no_approver");
  }
  return anyDoctor[0].doctorId;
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
      updatedAt: new Date(),
    })
    .where(eq(schema.persons.id, patient.personId));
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