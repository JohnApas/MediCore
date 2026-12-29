/** Audit entity types shown in a patient's log trail. */
export const PATIENT_ACTIVITY_ENTITY_TYPES = [
  "patient",
  "demographic_request",
  "doctor_patient_relationship",
] as const;

const FIELD_LABELS: Record<string, string> = {
  firstName: "first name",
  middleName: "middle name",
  lastName: "last name",
  suffix: "suffix",
  dateOfBirth: "birthdate",
  gender: "sex",
  mobileNumber: "contact number",
  email: "email address",
  addressLine1: "address",
  cityMunicipality: "city / municipality",
  province: "province",
  countryCode: "country",
};

export type PatientActivityRow = {
  entityType: string;
  action: string;
  oldValues: unknown;
  newValues: unknown;
  reason: string | null;
  /** Doctor a relationship entry is about. */
  doctorName: string | null;
};

type Values = Record<string, unknown>;

function asValues(value: unknown): Values {
  return value && typeof value === "object" ? (value as Values) : {};
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function joinClauses(clauses: string[]): string {
  if (clauses.length <= 1) return clauses[0] ?? "";
  return `${clauses.slice(0, -1).join(", ")} and ${clauses[clauses.length - 1]}`;
}

/** "contact number and address", or "2 fields" for entries recorded before field names were logged. */
function describeFields(values: Values): string {
  if (Array.isArray(values.fields)) {
    const labels = values.fields
      .filter((field): field is string => typeof field === "string")
      .map((field) => FIELD_LABELS[field] ?? field);
    if (labels.length > 0) return joinClauses(labels);
  }
  const count = typeof values.fieldCount === "number" ? values.fieldCount : null;
  if (count != null) return `${count} ${count === 1 ? "field" : "fields"}`;
  return "the demographics";
}

const GENDER_LABELS: Record<string, string> = { male: "Male", female: "Female" };

function displayValue(field: string, value: unknown): string {
  if (value == null || value === "") return "blank";
  const raw = String(value);
  if (field === "gender") return GENDER_LABELS[raw] ?? raw;
  return raw;
}

/**
 * "sex from Female to Male and last name from Santos to Reyes" when the entry logged
 * values; field names only for entries recorded before values were logged.
 */
function describeChanges(values: Values): string {
  if (Array.isArray(values.changes)) {
    const clauses = values.changes
      .filter((change): change is Values => change != null && typeof change === "object")
      .filter((change) => typeof change.field === "string")
      .map((change) => {
        const field = change.field as string;
        const label = FIELD_LABELS[field] ?? field;
        return `${label} from ${displayValue(field, change.from)} to ${displayValue(field, change.to)}`;
      });
    if (clauses.length > 0) return joinClauses(clauses);
  }
  return describeFields(values);
}

function withQuote(summary: string, quote: string | null): string {
  return quote ? `${summary}. Remarks: "${quote}"` : summary;
}

/** Plain-English summary of what the actor did to the patient, without the actor's name. */
export function describePatientActivity(row: PatientActivityRow): string {
  const before = asValues(row.oldValues);
  const after = asValues(row.newValues);
  const doctor = row.doctorName ?? "a doctor";

  if (row.entityType === "patient" && row.action === "created") {
    const patientNumber = text(after.patientNumber);
    return patientNumber ? `registered the patient as ${patientNumber}` : "registered the patient";
  }

  if (row.entityType === "demographic_request") {
    const changes = describeChanges(after);
    const remarks = text(after.remarks);
    if (row.action === "created") return withQuote(`drafted a change to ${changes}`, remarks);
    if (row.action === "updated") return withQuote(`revised the draft change to ${changes}`, remarks);
    if (row.action === "submitted") {
      const approver = text(after.approverName);
      return approver
        ? `sent the change to ${approver} for approval`
        : "submitted the demographics change for approval";
    }
    if (row.action === "applied") return withQuote(`changed ${changes}`, remarks);
    if (row.action === "approved") return withQuote(`approved the change to ${changes}`, row.reason);
    if (row.action === "denied") return withQuote(`denied the change to ${changes}`, row.reason);
  }

  if (row.entityType === "doctor_patient_relationship") {
    const type = text(after.relationshipType) ?? text(before.relationshipType);
    if (row.action === "created") return `linked ${doctor} as ${type ? `${type} ` : ""}doctor`;
    if (row.action === "updated" && text(after.status) === "ended") {
      return `ended the patient's relationship with ${doctor}`;
    }
  }

  return `${row.action} ${row.entityType.replaceAll("_", " ")}`;
}
