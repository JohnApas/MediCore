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