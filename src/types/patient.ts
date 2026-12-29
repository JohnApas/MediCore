export type PatientListItem = {
  patientId: string;
  patientNumber: string;
  patientStatus: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  dateOfBirth: string | null;
  gender: string | null;
  mobileNumber?: string | null;
  addressLine1: string | null;
  cityMunicipality: string | null;
  province: string | null;
  createdAt?: string;
  relationshipStatus: string;
};

export type PatientDetail = {
  patient: {
    id: string;
    patientNumber: string;
    patientStatus: string;
    personId: string;
    userId: string | null;
    gender: string | null;
  };
  demographics: {
    id: string;
    versionNumber: number;
    firstName: string;
    middleName: string | null;
    lastName: string;
    suffix: string | null;
    dateOfBirth: string | null;
    gender: string | null;
    mobileNumber: string | null;
    email: string | null;
    addressLine1: string | null;
    cityMunicipality: string | null;
    province: string | null;
    countryCode: string;
    approvedAt: string;
  } | null;
  relationships: Array<{
    id: string;
    doctorId: string;
    relationshipType: string;
    status: string;
    startDate: string;
    endDate: string | null;
  }>;
  /** `direct`: doctor's change applies immediately; `draft`: staff path with approval. */
  demographicsEditMode: "direct" | "draft" | "none";
  demographicsApprovers: Array<{ doctorId: string; displayName: string; isPrimary: boolean }>;
};

export type DuplicateCandidate = {
  patientId: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
};