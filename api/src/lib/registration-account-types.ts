/**
 * Registration account types — values must match
 * `src/utilities/constants/registration-account-types.ts`.
 */
export const REGISTRATION_ACCOUNT_TYPE_VALUES = ["patient", "doctor", "staff"] as const;

export type RegistrationAccountType = (typeof REGISTRATION_ACCOUNT_TYPE_VALUES)[number];
