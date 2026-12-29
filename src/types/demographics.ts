export type DemographicSnapshot = {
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
  countryCode: string | null;
};

export type DemographicChangeItem = {
  id: string;
  fieldName: string;
  oldValue: unknown;
  newValue: unknown;
};

export type DemographicRequest = {
  id: string;
  patientId: string;
  practiceId: string;
  status: string;
  changeSummary: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  decisionReason: string | null;
  baseDemographicsVersionId: string;
  submittedByUserId: string;
  assignedApproverDoctorId: string;
};

export type DemographicRequestDetail = {
  request: DemographicRequest;
  items: DemographicChangeItem[];
  before: DemographicSnapshot | null;
  after: DemographicSnapshot;
  isStale: boolean;
  currentDemographicsVersionId: string | null;
};

export type ApprovalInboxRow = {
  id: string;
  patientId: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
  changeSummary: string | null;
  submittedAt: string | null;
  isStale: boolean;
};