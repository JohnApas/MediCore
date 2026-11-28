# Authentication workflows

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 1 baseline)

Agents and developers should treat this file as the canonical **login and register** flow. Update it whenever auth UI or API behavior changes.

## Account types (registration)

Self-registration supports **account types**, not per-practice staff titles.

| Account type (`accountType`) | Meaning | Set at |
| --- | --- | --- |
| `doctor` | Licensed physician; may create practices and invite staff | `/register` — PRC license required |
| `staff` | Clinic staff umbrella (secretaries, nurses, pharmacists, encoders, …) | `/register` — no license |

**Source of truth (UI):** `src/utilities/constants/registration-account-types.ts` — add new registration categories here; the register form reads this list.

**API mirror:** `api/src/lib/registration-account-types.ts` (same `value` strings).

Per-practice roles (`secretary`, `nurse`, `pharmacist`, `encoder`) are **not** chosen at register. They are set when a doctor invites the user. See `src/utilities/constants/practice-staff-roles.ts` and [staff module](../staff/README.md).

## Register (`/register`)

**UI:** `src/app/auth/RegisterPage.tsx`  
**API:** `POST /api/v1/auth/register`

### Steps

1. User opens `/register` (or **Register** from the landing nav / login page).
2. User enters name, email, password (minimum **10 characters**), and **account type**:
   - **Doctor** — must provide PRC license number (≥ 3 characters).
   - **Staff** — no license; helper text lists practice roles assigned later via invitation.
3. Client validates with Zod (`useZodForm`); failures show field messages (no silent submit).
4. Client POSTs JSON to `/api/v1/auth/register` (via Vite proxy to API `:3000`).
5. API creates `person`, `user`, optional `doctor_profiles` row, audit log, and **session cookie** (`medicore_session`).
6. On success, client invalidates `auth` queries and navigates to `/app`.

### API errors (common)

| HTTP | Code | Cause |
| --- | --- | --- |
| 400 | `validation` | Missing doctor license, invalid body |
| 409 | `email_taken` | Email already registered |
| 500 | `internal` | Database / server error |
| 500 (proxy) | — | API not running — run `npm run dev:api` |

### Dev stubs

- Email verification is **not** required yet; `emailVerifiedAt` is set on register.
- Staff users have **no** `practice_staff_memberships` until they accept an invitation.

## Login (`/login`)

**UI:** `src/app/auth/LoginPage.tsx`  
**API:** `POST /api/v1/auth/login`

### Steps

1. User opens `/login`.
2. User enters email and password.
3. Client POSTs to `/api/v1/auth/login`.
4. API verifies password, updates `last_login_at`, issues session cookie.
5. On success, client invalidates `auth` queries and navigates to:
   - `location.state.from` if present (after `RequireAuth` redirect), else `/app`.

### API errors (common)

| HTTP | Code | Cause |
| --- | --- | --- |
| 401 | `invalid_credentials` | Wrong email or password |
| 403 | `account_inactive` | Account not active |

## Session and current user

- **Cookie:** `medicore_session`, HTTP-only, `SameSite=Lax` (see `api/src/lib/session.ts`).
- **Current user:** `GET /api/v1/auth/me` — used by `src/hooks/use-me.ts` and `RequireAuth`.
- **Logout:** `POST /api/v1/auth/logout` (not wired on all shells yet).

`/me` returns user profile, optional `doctorProfile`, accessible `practiceIds`, and active `staffMemberships` (each with practice `role`).

## Staff path after register

1. Doctor registers and creates a practice ([practices module](../practices/README.md)).
2. Doctor invites staff email with `intendedRole` ([staff workflows](../staff/workflows.md)).
3. Staff user registers with **account type Staff** (same email as invitation).
4. Staff signs in and accepts token at `/app/invite/accept`.

## Local development

See [usage/00-access.md](../../usage/00-access.md). Both `npm run dev:api` and `npm run dev` must be running for register/login to succeed through the UI.