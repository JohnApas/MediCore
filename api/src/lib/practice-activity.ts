/** Audit entity types shown in the practice activity log. */
export const PRACTICE_ACTIVITY_ENTITY_TYPES = [
  "practice",
  "practice_invitation",
  "practice_staff_membership",
] as const;

const ROLE_LABELS: Record<string, string> = {
  secretary: "Secretary",
  nurse: "Nurse",
  pharmacist: "Pharmacist",
  encoder: "Encoder",
};

export type PracticeActivityRow = {
  entityType: string;
  action: string;
  oldValues: unknown;
  newValues: unknown;
  practiceName: string | null;
  /** Staff member a membership entry is about. */
  subjectName: string | null;
};

type Values = Record<string, unknown>;

function asValues(value: unknown): Values {
  return value && typeof value === "object" ? (value as Values) : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function roleList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export function formatRoles(roles: readonly string[]): string {
  return roles.length > 0 ? roles.map((role) => ROLE_LABELS[role] ?? role).join(", ") : "no roles";
}

function sameRoles(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((role) => b.includes(role));
}

function joinClauses(clauses: string[]): string {
  if (clauses.length <= 1) return clauses[0] ?? "";
  return `${clauses.slice(0, -1).join(", ")} and ${clauses[clauses.length - 1]}`;
}

function describePracticeUpdate(before: Values, after: Values): string {
  const clauses: string[] = [];
  const oldName = text(before.name);
  const newName = text(after.name);
  if (newName && newName !== oldName) {
    clauses.push(`renamed the practice from "${oldName ?? "—"}" to "${newName}"`);
  }
  const oldTimezone = text(before.timezone);
  const newTimezone = text(after.timezone);
  if (newTimezone && newTimezone !== oldTimezone) {
    clauses.push(`changed the timezone from ${oldTimezone ?? "—"} to ${newTimezone}`);
  }
  const newStatus = text(after.status);
  if (newStatus && newStatus !== text(before.status)) {
    clauses.push(newStatus === "inactive" ? "set the practice to inactive" : "reactivated the practice");
  }
  return clauses.length > 0 ? joinClauses(clauses) : "saved the practice settings with no changes";
}

function describeMembershipUpdate(before: Values, after: Values, subject: string): string {
  const clauses: string[] = [];
  const newStatus = text(after.status);
  const oldStatus = text(before.status);
  if (newStatus && newStatus !== oldStatus) {
    if (newStatus === "suspended") clauses.push(`suspended ${subject}`);
    else if (newStatus === "revoked") clauses.push(`revoked ${subject}'s access`);
    else if (newStatus === "active") clauses.push(`reactivated ${subject}`);
    else clauses.push(`changed ${subject}'s status from ${oldStatus ?? "—"} to ${newStatus}`);
  }
  if (Array.isArray(after.roles)) {
    const oldRoles = roleList(before.roles);
    const newRoles = roleList(after.roles);
    if (!sameRoles(oldRoles, newRoles)) {
      clauses.push(`changed ${subject}'s roles from ${formatRoles(oldRoles)} to ${formatRoles(newRoles)}`);
    }
  }
  return clauses.length > 0 ? joinClauses(clauses) : `saved ${subject}'s membership with no changes`;
}

/** Plain-English summary of what the actor did, without the actor's name. */
export function describePracticeActivity(row: PracticeActivityRow): string {
  const before = asValues(row.oldValues);
  const after = asValues(row.newValues);
  const practice = row.practiceName ?? "the practice";
  const subject = row.subjectName ?? "a team member";

  if (row.entityType === "practice") {
    if (row.action === "created") return `created the practice ${text(after.name) ?? practice}`;
    if (row.action === "updated") return describePracticeUpdate(before, after);
  }

  if (row.entityType === "practice_invitation") {
    const email = text(after.email) ?? text(before.email) ?? "someone";
    const roles = formatRoles(roleList(after.roles ?? before.roles));
    if (row.action === "created") return `invited ${email} as ${roles}`;
    if (row.action === "resent") return `resent the invitation to ${email} (${roles})`;
    if (row.action === "cancelled") return `cancelled the invitation to ${email} (${roles})`;
    if (row.action === "declined") return `declined the invitation to join ${practice} as ${roles}`;
  }

  if (row.entityType === "practice_staff_membership") {
    if (row.action === "created") {
      return `accepted the invitation and joined ${practice} as ${formatRoles(roleList(after.roles))}`;
    }
    if (row.action === "updated") return describeMembershipUpdate(before, after, subject);
  }

  return `${row.action} ${row.entityType.replaceAll("_", " ")}`;
}

/** "Dr. Ana Reyes" for doctors, "Maria Santos" for staff, "System" when no actor was recorded. */
export function formatActorName(
  firstName: string | null,
  lastName: string | null,
  isDoctor: boolean,
): string {
  const name = [firstName, lastName].filter(Boolean).join(" ");
  if (!name) return "System";
  return isDoctor ? `Dr. ${name}` : name;
}
