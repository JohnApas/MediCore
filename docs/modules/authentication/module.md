---
module: authentication
status: Implemented
last_reviewed: 2026-12-28
source: api/src/routes/auth.ts, api/src/middleware/auth.ts, src/app/auth/, src/app/shell/, api/src/lib/session.ts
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
2. User fills in, in order: **First name**, **Last name**, **Birthday** (Month / Day / Year dropdowns),
   **Gender** (Male / Female radio buttons), **Email**, **Password** (≥10 chars), and a PRC license if doctor. All are required.
3. The form rejects dates that don't exist (e.g. February 30) and future dates, then sends
   `dateOfBirth` as `YYYY-MM-DD`.
4. API creates `person` (name, `date_of_birth`, `gender`), `user` (with `account_type`), optional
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

Any other `/app/*` URL redirects a patient to `/app/dashboard`. Doctors and staff who
open a patient page are redirected to `/app`.

### Login

**API:** `POST /api/v1/auth/login` — verifies password, sets cookie, updates `last_login_at`.

### Session / me

- Cookie: HttpOnly, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true` (`api/src/env.ts`).
- `GET /api/v1/auth/me` — user (including `accountType`, and `person.dateOfBirth` / `person.gender`), doctor profile, `practiceIds`, staff memberships.
  `accountType` reports `doctor` whenever a doctor profile exists, otherwise the stored `users.account_type`.
- `POST /api/v1/auth/logout` — clears cookie.

### Staff path after register

Doctor invites by email → staff registers with that email → accepts in-app on **Practices** (`/app/practices`, **Practice invitations** card).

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
| `users`, `persons`, `doctor_profiles` | Accounts; `users.account_type` is `patient`, `doctor`, or `staff` (column default `staff`); `persons.date_of_birth` and `persons.gender` are set at registration (nullable for older rows) |
| `sessions` | Hashed token rows |

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | 201 + Set-Cookie |
| POST | `/auth/login` | 200 + Set-Cookie |
| POST | `/auth/logout` | Clears cookie |
| GET | `/auth/me` | Requires session; the only protected route open to patients |
| GET | `/auth/session-check` | `{ authenticated }` |
| POST | `/auth/doctor-profile` | Late doctor onboarding (patients get `403 patient_forbidden`) |

## Permissions

Public register/login; all other routes require valid session. No practice scope on auth routes themselves.

Patient accounts may call only `register`, `login`, `logout`, `session-check`, and `me`.
`requireAuth()` rejects patients on every other protected route with `403 patient_forbidden`;
routes opt in with `requireAuth({ allowPatient: true })`.

## Integrations

- **Staff/practices** — invitations and memberships populate `/me`.
- **Audit** — user `created` on register.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| 500 on register via UI | API not running — `npm run dev:api` |
| Staff has empty practices | Invitation not accepted |
| Registered doctor/staff sees an empty sidebar and a welcome message | Account type was left on the **Patient** default |
| `500` on register after pulling this change | Database schema is behind: run `npm run db:migrate` (push-built databases: see [Database migrations](../../database/README.md#one-time-databases-built-with-dbpush)) |
| `400` on register from a script or API client | `dateOfBirth` (`YYYY-MM-DD`, real, not future) and `gender` are now required |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Register doctor + staff, sessions |
| `npm run smoke:negatives` | Revoked staff session denied |

## Implementation notes

- `api/src/middleware/auth.ts` resolves cookie → `userId` on protected routes and blocks patient accounts unless `allowPatient` is set.
- Databases created before `users.account_type` existed: after the schema update, older doctor rows have `account_type = 'staff'` until backfilled (`UPDATE users SET account_type = 'doctor' WHERE id IN (SELECT user_id FROM doctor_profiles)`). `/me` already reports them as `doctor`.
- Revoked staff memberships fail `assertPracticeAccess` on next request (session may remain until expiry).