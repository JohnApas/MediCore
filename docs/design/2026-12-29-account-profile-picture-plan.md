# Implementation plan: account profile picture, initials circle, and profile log trail

From [2026-12-29-account-profile-picture-design.md](2026-12-29-account-profile-picture-design.md).

## Builder calls

- Circle size: `size-28` on the Profile card, `size-9` in the top bar.
- Photo actions open a small **Profile photo** pop-up: **Take a photo**, **Upload a photo**, and **Remove photo** when a photo exists. The circle also accepts a dropped JPEG, PNG, or WebP.
- **Take a photo** uses `getUserMedia` in `ProfileCameraCapture` with a live circle, **Capture**, **Retake**, and **Save**. With no camera it shows **No camera detected**.
- Initials color is computed on the client from the user id, so `/auth/me` does not return a color.
- One Save that changes several fields appears as one log line that names each changed field.
- Photo files live under `api/uploads/profile-photos/`, named `{userId}` plus the file extension. `users.profile_photo_path` stores that relative path.
- Image GET is `GET /auth/me/photo`. Cache-Control is `private, no-cache`. The client cache-busts with `profilePhotoVersion` from `/auth/me`.

## 1. Schema

- Add nullable `users.profile_photo_path` (`varchar(255)`) in `api/src/db/schema.ts`.
- Generate and commit `api/drizzle/0004_users_profile_photo.sql` with its meta snapshot.
- Apply locally with `npm run db:migrate`.
- Gitignore `api/uploads/`.

## 2. API

- `GET /auth/me`: include `hasProfilePhoto` and `profilePhotoVersion` (`null` when no photo).
- `POST /auth/me/photo`: doctor or staff multipart upload. Accept JPEG, PNG, and WebP up to 2 MB. Reject other types. Replace any previous file. Write `audit_logs` `user` / `updated` with picture values.
- `GET /auth/me/photo`: return the signed-in user's image bytes. Patients get `403`. Missing photo is `404`.
- `DELETE /auth/me/photo`: delete the file, clear the path, write the remove audit row.
- `PATCH /auth/me`: skip the write and the audit row when nothing changed.
- `GET /profile-activity?cursor=&limit=`: signed-in user's own `user` / `updated` rows, newest first, paged like practice activity. Each entry is a sentence with actor name, changed field or picture, and time. Old and new values are omitted. Registration `created` rows stay out.

## 3. Account and shell UI

- Profile card: circle, bold full name including middle name, then email, birthday, gender, and license. Name rows leave the card. **Edit** stays and still opens the current modal.
- Tapping the circle opens the photo pop-up. Dropping a file uploads it.
- Top bar for doctors and staff: the same circle replaces the person icon and name, on every screen width, and still opens `/app/account`. Patients keep the current top bar.
- Log trail card on the right of Profile on wide screens. On a phone the card is hidden and a history button opens it in a pop-up.

## 4. Docs

Update authentication and audit module docs, usage access, practices, and known issues, `docs/api/README.md`, data dictionary, ERD, data flows, and the design index. Mark the design Implemented when the UI is in.

## 5. Verify

`npm run typecheck`, `npm run test:api`, and `npm run build`. Browser: doctor Account shows initials or photo, take/upload/drop/remove, top bar updates, log trail names the change. Staff without a photo sees stable initials.
