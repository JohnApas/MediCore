import { z } from "zod";

/**
 * Account types offered on self-registration (`/register`).
 * Add entries here when new registration categories are supported; the register
 * form and Zod schemas should consume this list — do not hardcode options in pages.
 *
 * API: keep `api/src/lib/registration-account-types.ts` in sync (same `value` strings).
 */
export const REGISTRATION_ACCOUNT_TYPES = [
  {
    value: "doctor",
    label: "Doctor",
    description:
      "Licensed physician with a PRC license. You can create and own practices after registration.",
    requiresLicense: true,
  },
  {
    value: "staff",
    label: "Staff",
    description:
      "Clinic staff account. Secretaries, nurses, pharmacists, encoders, and similar roles register here; your specific practice role is assigned when a doctor invites you.",
    requiresLicense: false,
  },
] as const;

export type RegistrationAccountType = (typeof REGISTRATION_ACCOUNT_TYPES)[number]["value"];

const valueTuple = REGISTRATION_ACCOUNT_TYPES.map((t) => t.value) as [
  RegistrationAccountType,
  ...RegistrationAccountType[],
];

export const registrationAccountTypeSchema = z.enum(valueTuple);

export const defaultRegistrationAccountType: RegistrationAccountType =
  REGISTRATION_ACCOUNT_TYPES[0].value;

export function getRegistrationAccountType(value: RegistrationAccountType) {
  return REGISTRATION_ACCOUNT_TYPES.find((t) => t.value === value);
}