type Values = Record<string, unknown>;

const FIELD_LABELS: Array<{ key: string; label: string }> = [
  { key: "firstName", label: "first name" },
  { key: "middleName", label: "middle name" },
  { key: "lastName", label: "last name" },
  { key: "dateOfBirth", label: "birthday" },
  { key: "gender", label: "gender" },
  { key: "licenseNumber", label: "license" },
];

function asValues(value: unknown): Values {
  return value && typeof value === "object" ? (value as Values) : {};
}

function joinClauses(clauses: string[]): string {
  if (clauses.length <= 1) return clauses[0] ?? "";
  return `${clauses.slice(0, -1).join(", ")} and ${clauses[clauses.length - 1]}`;
}

/** "Dr. John Clyde Apas" for doctors, "Maria Santos" for staff. */
export function formatProfileActorName(
  firstName: string | null,
  middleName: string | null,
  lastName: string | null,
  isDoctor: boolean,
): string {
  const name = [firstName, middleName, lastName].filter((part) => part && part.trim()).join(" ");
  if (!name) return "System";
  return isDoctor ? `Dr. ${name}` : name;
}

export function describeProfileActivity(oldValues: unknown, newValues: unknown): string {
  const before = asValues(oldValues);
  const after = asValues(newValues);
  const photo = after.profilePhoto;
  if (photo === "updated") return "updated profile picture";
  if (photo === null && "profilePhoto" in after) return "removed profile picture";

  const changed = FIELD_LABELS.filter(({ key }) => before[key] !== after[key]).map(({ label }) => label);
  if (changed.length === 0) return "updated profile";
  return `updated ${joinClauses(changed)}`;
}
