/**
 * Gender options collected at registration.
 *
 * API: keep `api/src/lib/genders.ts` in sync (same `value` strings).
 */
export const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
] as const;

export type Gender = (typeof GENDERS)[number]["value"];
