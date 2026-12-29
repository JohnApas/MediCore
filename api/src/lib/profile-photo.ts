import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError } from "./errors.js";

export const PROFILE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

const PHOTO_DIR = path.resolve(fileURLToPath(new URL("../../uploads/profile-photos", import.meta.url)));

const TYPES = {
  "image/jpeg": { ext: "jpg", mime: "image/jpeg" },
  "image/png": { ext: "png", mime: "image/png" },
  "image/webp": { ext: "webp", mime: "image/webp" },
} as const;

export type ProfilePhotoType = (typeof TYPES)[keyof typeof TYPES];

function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

export function detectProfilePhotoType(bytes: Uint8Array): ProfilePhotoType | null {
  if (bytes.length >= 3 && startsWith(bytes, [0xff, 0xd8, 0xff])) return TYPES["image/jpeg"];
  if (bytes.length >= 8 && startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return TYPES["image/png"];
  }
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return TYPES["image/webp"];
  }
  return null;
}

export function profilePhotoRelativePath(userId: string, ext: string) {
  return `profile-photos/${userId}.${ext}`;
}

export function resolveProfilePhotoFile(relativePath: string) {
  const fileName = path.basename(relativePath);
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(fileName)) {
    throw new ApiError(404, "Profile photo not found", "not_found");
  }
  return path.join(PHOTO_DIR, fileName);
}

export function mimeForProfilePhotoPath(relativePath: string) {
  if (relativePath.endsWith(".png")) return "image/png";
  if (relativePath.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function saveProfilePhoto(userId: string, bytes: Uint8Array, type: ProfilePhotoType) {
  await mkdir(PHOTO_DIR, { recursive: true });
  const relativePath = profilePhotoRelativePath(userId, type.ext);
  await writeFile(resolveProfilePhotoFile(relativePath), bytes);
  return relativePath;
}

export async function deleteProfilePhotoFile(relativePath: string | null | undefined) {
  if (!relativePath) return;
  try {
    await unlink(resolveProfilePhotoFile(relativePath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

export async function readProfilePhotoUpload(file: unknown) {
  if (!(file instanceof File)) {
    throw new ApiError(400, "Choose a JPEG, PNG, or WebP photo", "validation");
  }
  if (file.size > PROFILE_PHOTO_MAX_BYTES) {
    throw new ApiError(400, "Photo must be 2 MB or smaller", "validation");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectProfilePhotoType(bytes);
  if (!type) {
    throw new ApiError(400, "Choose a JPEG, PNG, or WebP photo", "validation");
  }
  return { bytes, type };
}
