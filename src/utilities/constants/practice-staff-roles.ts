import { z } from "zod";

/**
 * Per-practice staff roles (assigned via invitation, not at self-registration).
 * Staff users register as account type `staff`; the doctor picks one or more
 * `intendedRoles` on invite and can change them later.
 *
 * API: keep `api/src/lib/practice-staff-roles.ts` in sync (same `value` strings).
 */
export const PRACTICE_STAFF_ROLES = [
  { value: "secretary", label: "Secretary" },
  { value: "nurse", label: "Nurse" },
  { value: "pharmacist", label: "Pharmacist" },
  { value: "encoder", label: "Encoder" },
] as const;

export type PracticeStaffRole = (typeof PRACTICE_STAFF_ROLES)[number]["value"];

export function formatPracticeStaffRoleLabels(): string {
  return PRACTICE_STAFF_ROLES.map((r) => r.label).join(", ");
}

/** Labels in the fixed role order, e.g. "Secretary, Pharmacist". Unknown values pass through. */
export function formatRoleLabels(values: readonly string[]): string {
  const known = PRACTICE_STAFF_ROLES.filter((r) => values.includes(r.value)).map((r) => r.label);
  const unknown = values.filter((v) => !PRACTICE_STAFF_ROLES.some((r) => r.value === v));
  return [...known, ...unknown].join(", ");
}

const roleTuple = PRACTICE_STAFF_ROLES.map((r) => r.value) as [PracticeStaffRole, ...PracticeStaffRole[]];

export const practiceStaffRoleSchema = z.enum(roleTuple);

export const practiceStaffRolesSchema = z.array(practiceStaffRoleSchema).min(1, "Select at least one role");

export const defaultPracticeStaffRole: PracticeStaffRole = PRACTICE_STAFF_ROLES[0].value;
