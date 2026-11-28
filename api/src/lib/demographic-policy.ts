/** Pure demographic change-request lifecycle rules (plan §8, Phase 7 tests). */

export function canEditDemographicDraft(status: string): boolean {
  return status === "draft";
}

export function canSubmitDemographicDraft(status: string): boolean {
  return status === "draft";
}

export function canDoctorDecideDemographic(status: string): boolean {
  return status === "for_approval";
}
