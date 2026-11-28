/** Pure clinical record lifecycle rules (plan §8, Phase 7 tests). */

export type ClinicalDraftMutation =
  | "allowed"
  | "invalid_state"
  | "forbidden_author";

export function canMutateClinicalDraft(
  status: string,
  recordDoctorId: string,
  actorDoctorProfileId: string,
): ClinicalDraftMutation {
  if (status !== "draft") {
    return "invalid_state";
  }
  if (recordDoctorId !== actorDoctorProfileId) {
    return "forbidden_author";
  }
  return "allowed";
}

export function canAmendClinicalRecord(status: string): boolean {
  return status === "signed" || status === "amended";
}
