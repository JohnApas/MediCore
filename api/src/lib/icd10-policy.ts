/** ICD-10 catalogue rules (plan §8, §10 unit tests). */

export function canPatchIcd10Description(
  isCustom: boolean,
  descriptionProvided: boolean,
): boolean {
  if (!descriptionProvided) return true;
  return isCustom;
}

export function icd10StatusChangeAction(
  previousStatus: string,
  nextStatus: string,
): "updated" | "reactivated" | "deactivated" | "retired" {
  if (previousStatus === nextStatus) return "updated";
  if (nextStatus === "active") return "reactivated";
  if (nextStatus === "inactive") return "deactivated";
  return "retired";
}