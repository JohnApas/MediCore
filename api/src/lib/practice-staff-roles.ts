import { z } from "zod";

/**
 * Practice staff roles — values must match
 * `src/utilities/constants/practice-staff-roles.ts`.
 */
export const PRACTICE_STAFF_ROLE_VALUES = [
  "secretary",
  "nurse",
  "pharmacist",
  "encoder",
] as const;

export type PracticeStaffRole = (typeof PRACTICE_STAFF_ROLE_VALUES)[number];

export const PRACTICE_STAFF_ROLE_SET = new Set<string>(PRACTICE_STAFF_ROLE_VALUES);

/** Removes duplicates and sorts into `PRACTICE_STAFF_ROLE_VALUES` order. */
export function normalizeRoles(roles: readonly PracticeStaffRole[]): PracticeStaffRole[] {
  const picked = new Set(roles);
  return PRACTICE_STAFF_ROLE_VALUES.filter((role) => picked.has(role));
}

export function rolesOverlap(a: readonly string[], b: readonly string[]): boolean {
  return a.some((role) => b.includes(role));
}

/** One or more staff roles; stored de-duplicated in a fixed order. */
export const practiceStaffRolesSchema = z
  .array(z.enum(PRACTICE_STAFF_ROLE_VALUES))
  .min(1, "Select at least one role")
  .transform(normalizeRoles);
