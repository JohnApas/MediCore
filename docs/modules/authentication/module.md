---
module: authentication
status: Implemented
last_reviewed: 2026-11-28
source: api/src/routes/auth.ts, src/app/auth/, api/src/lib/session.ts
---

# Authentication

## Purpose & scope

Registration, login, session cookies, and `/me` context for practice-scoped workflows.

**In scope:** doctor/staff self-registration, password login, HttpOnly session, logout, doctor-profile late path.  
**Out of scope:** MFA, email verification, patient accounts.  
**UI:** [docs/usage/00-access.md](../../usage/00-access.md) (login/register steps)

## Workflows

### Account types (registration)

| `accountType` | Meaning |
| --- | --- |
| `doctor` | May create practices; license required at register |
| `staff` | Clinic staff umbrella; practice role assigned on invite |

Constants: `src/utilities/constants/registration-account-types.ts`, `api/src/lib/registration-account-types.ts`.

Practice roles (`secretary`, `nurse`, …) are set at invitation accept — [staff module](../staff/).

### Register

**UI:** `RegisterPage` · **API:** `POST /api/v1/auth/register`

1. User submits name, email, password (≥10 chars), account type (+ license if doctor).
2. API creates `person`, `user`, optional `doctor_profiles`, audit, session cookie `medicore_session`.
3. Client navigates to `/app`.

### Login

**API:** `POST /api/v1/auth/login` — verifies password, sets cookie, updates `last_login_at`.

### Session / me

- Cookie: HttpOnly, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true` (`api/src/env.ts`).
- `GET /api/v1/auth/me` — user, doctor profile, `practiceIds`, staff memberships.
- `POST /api/v1/auth/logout` — clears cookie.

### Staff path after register

Doctor invites by email → staff registers with that email → accepts in-app at `/app/invitations`.

## Business rules

- Inactive accounts cannot log in (`account_inactive`).
- Email lowercased server-side; duplicate email → `409 email_taken`.
- Sessions expire after 14 days (`api/src/lib/session.ts`).
- Login is limited to 20 attempts per email in a 15-minute window (`429 rate_limited`).

## Data model

| Entity | Role |
| --- | --- |
| `users`, `persons`, `doctor_profiles` | Accounts |
| `sessions` | Hashed token rows |

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | 201 + Set-Cookie |
| POST | `/auth/login` | 200 + Set-Cookie |
| POST | `/auth/logout` | Clears cookie |
| GET | `/auth/me` | Requires session |
| GET | `/auth/session-check` | `{ authenticated }` |
| POST | `/auth/doctor-profile` | Late doctor onboarding |

## Permissions

Public register/login; all other routes require valid session. No practice scope on auth routes themselves.

## Integrations

- **Staff/practices** — invitations and memberships populate `/me`.
- **Audit** — user `created` on register.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| 500 on register via UI | API not running — `npm run dev:api` |
| Staff has empty practices | Invitation not accepted |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Register doctor + staff, sessions |
| `npm run smoke:negatives` | Revoked staff session denied |

## Implementation notes

- `api/src/middleware/auth.ts` resolves cookie → `userId` on protected routes.
- Revoked staff memberships fail `assertPracticeAccess` on next request (session may remain until expiry).