export type ClinicalRecordStatus = "draft" | "signed" | "amended" | "entered_in_error";

export type ClinicalRecordType = "consultation" | "follow_up" | "procedure" | "other";

export type ClinicalDiagnosis = {
  id: string;
  clinicalRecordId: string | null;
  icd10CodeId: string | null;
  codeSnapshot: string;
  descriptionSnapshot: string;
  diagnosisType: "primary" | "secondary" | "differential" | "history";
  notes: string | null;
  createdByUserId: string;
  createdAt: string;
};

export type ClinicalRecord = {
  id: string;
  patientId: string;
  practiceId: string;
  doctorId: string;
  encounterDate: string;
  recordType: ClinicalRecordType;
  chiefComplaint: string | null;
  historyOfPresentIllness: string | null;
  physicalExamination: string | null;
  assessment: string | null;
  plan: string | null;
  status: ClinicalRecordStatus;
  signedByUserId: string | null;
  signedAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type ClinicalRecordVersion = {
  id: string;
  clinicalRecordId: string;
  versionNumber: number;
  recordSnapshot: Record<string, unknown>;
  versionType: "initial" | "amendment";
  amendmentReason: string | null;
  changedByUserId: string;
  changedAt: string;
};

export type DiagnosisInput = {
  icd10CodeId?: string;
  code?: string;
  description?: string;
  diagnosisType: ClinicalDiagnosis["diagnosisType"];
  notes?: string;
};