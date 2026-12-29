const INITIALS_FILLS = ["#36746E", "#418FAF", "#3762E3", "#101729"] as const;

export function profileInitials(firstName: string, lastName: string) {
  const first = firstName.trim().charAt(0);
  const last = lastName.trim().charAt(0);
  return `${first}${last}`.toUpperCase() || "?";
}

export function profileDisplayName(firstName: string, middleName: string | null | undefined, lastName: string) {
  return [firstName, middleName, lastName]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" ");
}

export function profileInitialsFill(userId: string) {
  let hash = 0;
  for (let index = 0; index < userId.length; index += 1) {
    hash = (hash * 31 + userId.charCodeAt(index)) >>> 0;
  }
  return INITIALS_FILLS[hash % INITIALS_FILLS.length];
}

export function profilePhotoUrl(version: string | null) {
  const params = version ? `?v=${encodeURIComponent(version)}` : "";
  return `/api/v1/auth/me/photo${params}`;
}

export const PROFILE_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const PROFILE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export function profilePhotoClientError(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.type !== "") {
    return "Choose a JPEG, PNG, or WebP photo";
  }
  if (file.size > PROFILE_PHOTO_MAX_BYTES) {
    return "Photo must be 2 MB or smaller";
  }
  return null;
}
