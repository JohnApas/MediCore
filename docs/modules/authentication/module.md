---
module: authentication
status: Implemented
last_reviewed: 2026-12-29
source: api/src/routes/auth.ts, api/src/routes/profile-activity.ts, api/src/middleware/auth.ts, src/app/auth/, src/app/settings/, src/app/shell/, api/src/lib/session.ts
---

# Authentication

## Purpose & scope

Registration, login, session cookies, and `/me` context for practice-scoped workflows.

**In scope:** patient/doctor/staff self-registration, patient welcome page, password login, HttpOnly session, logout, doctor-profile late path.  
**Out of scope:** MFA, email verification, linking a patient account to a clinic patient record (portal).  
**UI:** [docs/usage/00-access.md](../../usage/00-access.md) (login/register steps)

## Workflows

### Account types (registration)

| `accountType` | Meaning |
| --- | --- |
| `patient` | **Default.** Personal account; sees `/app` with an empty sidebar and a welcome message |
| `doctor` | May create practices; license required at register |
| `staff` | Clinic staff umbrella; practice role assigned on invite |

Constants: `src/utilities/constants/registration-account-types.ts`, `api/src/lib/registration-account-types.ts`.
The value is stored on `users.account_type`.

Practice roles (`secretary`, `nurse`, …) are set at invitation accept — [staff module](../staff/).

### Register

**UI:** `RegisterPage` · **API:** `POST /api/v1/auth/register`

1. **Account type** is the first field on the form and defaults to **Patient**.
2. User fills in, in order: **First name**, **Last name**, **Middle name** (optional), **Birthday** (Month / Day / Year dropdowns),
   **Gender** (Male / Female radio buttons), **Email**, **Password** (≥10 chars), and **PRC license number**.
   First name, last name, birthday, gender, email, and password are required. Middle name is optional for every account type.
   Doctors must enter a license. Staff may enter one. Patients do not see the license field.
3. The form rejects dates that don't exist (e.g. February 30) and future dates, then sends
   `dateOfBirth` as `YYYY-MM-DD`.
4. API creates `person` (name, including optional `middle_name`, `date_of_birth`, `gender`), `user` (with `account_type`, and optional staff `license_number`), optional
   `doctor_profiles`, audit, session cookie `medicore_session`.
5. Client navigates to `/app`.

Gender values: `male`, `female`, stored as text in `persons.gender` (`varchar(32)`), so new
options only need new entries in both constant files, not a schema change
(`src/utilities/constants/genders.ts`, `api/src/lib/genders.ts`; keep in sync).

### Patient landing page

Patients use the same `AppShell` as every other role, with these differences:

- The left sidebar shows **Dashboard** (`/app/dashboard`), **Appointments**
  (`/app/appointments`), and **Results** (`/app/results`, lab and imaging).
- The top bar hides the practice switcher (name and **Sign out** remain).
- **Dashboard** shows `PatientWelcome`, a centered card with the logo, **WELCOME**, the
  patient's full name in capitals, and a short greeting.
- **Appointments** and **Results** are placeholder pages (`src/app/patient-portal/`);
  they call no API yet.

Any other `/app/*` URL redirects a patient to `/app/dashboard`.

### Doctor and staff landing page

Doctors and staff land on `/app/dashboard` after sign-in. The left sidebar shows
**Dashboard**, then **Patients**. The dashboard reuses `PatientWelcome`. Clicking the
circle in the top bar opens **Account** (`/app/account`) with a **Practices** tab. The old `/app/settings` URL redirects there.
Appointments and Results stay patient-only; doctors and staff who open those pages
are redirected to `/app`.

### Login

**API:** `POST /api/v1/auth/login` — verifies password, sets cookie, updates `last_login_at`.

### Session / me

- Cookie: HttpOnly, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true` (`api/src/env.ts`).
- `GET /api/v1/auth/me` — user (including `accountType`, `person.firstName` / `middleName` / `lastName` / `dateOfBirth` / `gender`, staff `licenseNumber`, `hasProfilePhoto`, and `profilePhotoVersion`), doctor profile, `practiceIds`, staff memberships.
  `accountType` reports `doctor` whenever a doctor profile exists, otherwise the stored `users.account_type`.
  Staff `licenseNumber` is `null` when empty. Doctors keep the license on `doctorProfile`.
  `hasProfilePhoto` is true when `users.profile_photo_path` is set. `profilePhotoVersion` is the user `updated_at` ISO time when a photo exists, otherwise `null`. The image itself is not in this payload.
- `PATCH /api/v1/auth/me` — doctor or staff updates their own profile. Body: `firstName`, optional `middleName`, `lastName`, `dateOfBirth`, `gender`, and `licenseNumber`. Email is ignored. Patients get `403 patient_forbidden`. A Save that changes nothing writes no audit row.
- `POST /api/v1/auth/me/photo` — doctor or staff multipart upload. Field `photo`. JPEG, PNG, or WebP up to 2 MB. Replaces any previous file.
- `GET /api/v1/auth/me/photo` — signed-in doctor's or staff member's own photo bytes. `Cache-Control: private, no-cache`. Missing photo is `404`.
- `DELETE /api/v1/auth/me/photo` — removes the stored file and clears the path.
- `GET /api/v1/profile-activity?cursor=&limit=` — the signed-in user's own profile `updated` rows, newest first, paged like practice activity. Each entry is a sentence: actor, changed field or picture, and time. Old and new values are omitted. Registration `created` rows stay out.
- `POST /api/v1/auth/logout` — clears cookie.

### Staff path after register

Doctor invites by email → staff registers with that email → accepts in-app from **Approvals** in the top bar.

### Account profile

**UI:** `/app/account` · **API:** `GET` and `PATCH /api/v1/auth/me`, photo routes, `GET /profile-activity`

Doctors and staff open Account from the circle in the top bar. The profile card has **Edit** in its top-right corner and shows that circle near the top: the photo when one exists, otherwise the first letter of the first name and the first letter of the last name on a stable logo color. The bold name under the circle is first name, middle name when present, and last name. Email, birthday, gender, and license stay under the name. A missing birthday, gender, or license shows as a dash. Hovering the circle shows **Change profile image**. Tapping it opens **Profile picture**, with the current photo or initials, **Upload new photo**, **Take a photo**, and, when a photo exists, **Remove photo**. **Take a photo** opens the device camera in a live circle inside the same pop-up. **Capture** freezes the frame, **Retake** returns to the live view, and **Save** uploads the square around the circle as a JPEG. **Back** returns to the photo actions. With no camera, the pop-up shows **No camera detected**. Blocked access or a busy camera shows its own message. The camera stops when leaving that view or closing the pop-up. The pop-up closes from the close icon, Escape, or a click outside. A photo can also be dropped on the circle. **Edit** opens a modal. Email is shown disabled. **Cancel** closes without saving. **Save** writes immediately. First name, last name, birthday, and gender are required on Save. Middle name may stay blank. Staff license may stay blank. A doctor license cannot be cleared. A **Log trail** card sits to the right of Profile on a wide screen; on a phone a history button opens it in a pop-up. Each line names who changed a field or the picture, and when.

## Business rules

- Inactive accounts cannot log in (`account_inactive`).
- Email lowercased server-side; duplicate email → `409 email_taken`.
- Sessions expire after 14 days (`api/src/lib/session.ts`).
- Login is limited to 20 attempts per email in a 15-minute window (`429 rate_limited`).
- Patient accounts are not linked to `patient_profiles` and have no practice access.
- Patient accounts cannot become doctors through `/auth/doctor-profile`; late doctor onboarding sets `account_type` to `doctor` for staff users.

## Data model

| Entity | Role |
| --- | --- |
| `users`, `persons`, `doctor_profiles` | Accounts; `users.account_type` is `patient`, `doctor`, or `staff` (column default `staff`); staff may store an optional `users.license_number`; optional `users.profile_photo_path` points at a file under `api/uploads/profile-photos/`; `persons.middle_name`, `persons.date_of_birth`, and `persons.gender` are nullable for older rows |
| `sessions` | Hashed token rows |

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | 201 + Set-Cookie |
| POST | `/auth/login` | 200 + Set-Cookie |
| POST | `/auth/logout` | Clears cookie |
| GET | `/auth/me` | Requires session; the only protected route open to patients |
| PATCH | `/auth/me` | Doctor or staff updates own profile; patients get `403 patient_forbidden` |
| POST | `/auth/me/photo` | Doctor or staff uploads own JPEG, PNG, or WebP (max 2 MB) |
| GET | `/auth/me/photo` | Own photo bytes; not a public URL |
| DELETE | `/auth/me/photo` | Removes own photo |
| GET | `/profile-activity` | Own profile `updated` audit rows, newest first |
| GET | `/auth/session-check` | `{ authenticated }` |
| POST | `/auth/doctor-profile` | Late doctor onboarding (patients get `403 patient_forbidden`) |

## Permissions

Public register/login; all other routes require valid session. No practice scope on auth routes themselves.

Patient accounts may call only `register`, `login`, `logout`, `session-check`, and `GET /me`.
`requireAuth()` rejects patients on every other protected route, including `PATCH /me`, photo routes, and `GET /profile-activity`, with `403 patient_forbidden`;
routes opt in with `requireAuth({ allowPatient: true })`. A user may change only their own profile and photo, and may read only their own profile log.

## Integrations

- **Staff/practices** — invitations and memberships populate `/me`.
- **Audit** — user `created` on register; user `updated` on profile Save, photo upload, photo replace, and photo remove.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| 500 on register via UI | API not running — `npm run dev:api` |
| Staff has empty practices | Invitation not accepted |
| Registered doctor/staff sees an empty sidebar and a welcome message | Account type was left on the **Patient** default |
| `500` on register after pulling this change | Database schema is behind: run `npm run db:migrate` (push-built databases: see [Database migrations](../../database/README.md#one-time-databases-built-with-dbpush)) |
| `400` on register from a script or API client | `dateOfBirth` (`YYYY-MM-DD`, real, not future) and `gender` are required. A license, when sent, must be 3 to 64 characters |
| `400` on profile Save | First name, last name, birthday, and gender are required. Doctors must keep a license. Staff may clear theirs |
| `400` on photo upload | File must be JPEG, PNG, or WebP and at most 2 MB |
| **Take a photo** cannot open the camera | Camera access needs HTTPS or localhost and browser permission. Close other apps using the camera. |
| Photo missing after upload | `api/uploads/profile-photos/` must stay on the API host; the path is stored on `users.profile_photo_path` |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Register doctor + staff, sessions |
| `npm run smoke:negatives` | Revoked staff session denied |

## Implementation notes

- `api/src/middleware/auth.ts` resolves cookie → `userId` on protected routes and blocks patient accounts unless `allowPatient` is set.
- Photo files are gitignored under `api/uploads/` and served only through `GET /auth/me/photo`.
- Databases created before `users.account_type` existed: after the schema update, older doctor rows have `account_type = 'staff'` until backfilled (`UPDATE users SET account_type = 'doctor' WHERE id IN (SELECT user_id FROM doctor_profiles)`). `/me` already reports them as `doctor`.
- Revoked staff memberships fail `assertPracticeAccess` on next request (session may remain until expiry).