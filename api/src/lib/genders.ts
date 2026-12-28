/**
 * Gender values collected at registration — must match
 * `src/utilities/constants/genders.ts`.
 */
export const GENDER_VALUES = ["male", "female"] as const;

export type Gender = (typeof GENDER_VALUES)[number];
