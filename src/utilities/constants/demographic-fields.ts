import { GENDERS } from "@/utilities/constants/genders";

/** Readable names for demographic field keys. API: `FIELD_LABELS` in `api/src/lib/patient-activity.ts`. */
export const DEMOGRAPHIC_FIELD_LABELS: Record<string, string> = {
  firstName: "First name",
  middleName: "Middle name",
  lastName: "Last name",
  suffix: "Suffix",
  dateOfBirth: "Date of birth",
  gender: "Sex",
  mobileNumber: "Mobile",
  email: "Email",
  addressLine1: "Address",
  cityMunicipality: "City",
  province: "Province",
  countryCode: "Country",
};

export function demographicFieldLabel(field: string): string {
  return DEMOGRAPHIC_FIELD_LABELS[field] ?? field;
}

export function demographicFieldValue(field: string, value: unknown): string {
  if (value == null || value === "") return "—";
  if (field === "gender") return GENDERS.find((g) => g.value === value)?.label ?? String(value);
  return String(value);
}
