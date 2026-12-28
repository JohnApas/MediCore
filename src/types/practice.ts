export type Practice = {
  id: string;
  name: string;
  timezone: string;
  status: string;
  ownerDoctorId: string;
  /** `suspended` when the signed-in staff member is suspended here (no patient access). */
  accessStatus: "active" | "suspended";
};