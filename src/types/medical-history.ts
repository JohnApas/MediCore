export type MedicalHistoryType =
  | "medical"
  | "surgical"
  | "family"
  | "social"
  | "allergy"
  | "medication"
  | "other";

export type MedicalHistoryStatus = "active" | "archived" | "entered_in_error";

export type MedicalHistoryContent = {
  title?: string;
  notes?: string;
  source?: "patient_reported" | "clinician";
  substance?: string;
  reaction?: string;
  severity?: string;
  medicationName?: string;
  dose?: string;
  frequency?: string;
  conditionName?: string;
  procedureName?: string;
  relationship?: string;
  onsetDate?: string;
};

export type MedicalHistoryItem = {
  id: string;
  patientId: string;
  practiceId: string;
  doctorId: string;
  historyType: MedicalHistoryType;
  content: MedicalHistoryContent;
  status: MedicalHistoryStatus;
  recordedByUserId: string;
  recordedAt: string;
  updatedAt: string;
};

export type MedicalHistoryChangeLog = {
  id: string;
  medicalHistoryId: string;
  action: string;
  oldValues: unknown;
  newValues: unknown;
  changedByUserId: string;
  changedAt: string;
  reason: string | null;
};