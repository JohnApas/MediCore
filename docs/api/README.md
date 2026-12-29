# API conventions

**Last updated:** 2026-12-29  
**Status:** Implemented (Phase 1–6 baseline)

## Base URL

- Local API: `http://localhost:3000/api/v1`
- Frontend dev proxies `/api` via Vite to the API.

## Authentication

- Session cookie `medicore_session` (HttpOnly, SameSite=Lax).
- Send credentials on every browser request (`credentials: "include"`).
- Unauthenticated calls to protected routes return `401` with JSON `{ error: { message, code } }`.
- Patient accounts may only call `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/session-check`, and `GET /auth/me`.
  Every other protected route, including `PATCH /auth/me`, photo routes, and `GET /profile-activity`, returns `403` with code `patient_forbidden`.

## Implemented routes

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | Patient (default in UI), doctor, or staff self-registration; requires `dateOfBirth` (`YYYY-MM-DD`) and `gender`. `middleName` is optional. Staff `licenseNumber` is optional |
| POST | `/auth/login` | Sets session cookie |
| POST | `/auth/logout` | Clears session |
| GET | `/auth/me` | Account (incl. `accountType`), memberships, doctor profile, staff `licenseNumber`, `hasProfilePhoto` |
| PATCH | `/auth/me` | Doctor or staff updates own name, birthday, gender, and license. Email is ignored. No-op Save writes no audit row |
| POST | `/auth/me/photo` | Doctor or staff multipart `photo` (JPEG, PNG, or WebP, max 2 MB) |
| GET | `/auth/me/photo` | Own profile photo bytes; authenticated and private |
| DELETE | `/auth/me/photo` | Removes own profile photo |
| GET | `/profile-activity?limit=&cursor=` | Own profile log trail, paged (default 20, max 50; `nextCursor`) |
| GET | `/auth/session-check` | `{ authenticated: boolean }` |
| POST | `/auth/doctor-profile` | Late doctor onboarding |
| GET/POST | `/practices` | List / create (doctor) |
| GET/PATCH | `/practices/:practiceId` | Practice detail / settings |
| GET | `/practices/:practiceId/doctors` | Active doctors (link patient UI) |
| GET | `/practices/:practiceId/staff?limit=&cursor=&email=` | Staff directory, paged (default 20, max 50; `nextCursor`) |
| GET | `/practices/:practiceId/invitations?limit=&cursor=` | Open invitations (doctor), paged (default 10, max 50; `nextCursor`) |
| POST | `/practices/:practiceId/invitations` | Invite staff (`{ email, intendedRoles: string[] }`, one or more roles) |
| POST | `/practices/:practiceId/invitations/:id/resend` | Reset expiry |
| POST | `/practices/:practiceId/invitations/:id/cancel` | Withdraw open invite (doctor) |
| GET | `/invitations/mine?limit=&cursor=` | Pending invites for signed-in email, paged (default 10, max 50; `nextCursor`) |
| POST | `/invitations/:id/accept` | Accept in-app |
| POST | `/invitations/:id/decline` | Decline in-app |
| POST | `/invitations/accept` | Accept invite token (legacy) |
| PATCH | `/staff-memberships/:id` | Roles/status changes (`{ roles?: string[], status? }`, audited) |
| GET/POST | `/practices/:practiceId/patients` | Directory (`q`, `status`, `recent=1`, `limit`, `offset`) / register |
| GET | `/practices/:practiceId/patients/duplicate-candidates` | Duplicate review |
| GET | `/patients/:patientId?practiceId=` | Overview (practice-scoped) |
| GET | `/patients/:patientId/activity?practiceId=` | Patient log trail: actor, time, plain-English summary (staff see own only) |
| POST | `/doctor-patient-relationships` | Link doctor + patient |
| POST | `/doctor-patient-relationships/:id/end` | End relationship |
| POST | `/patients/:id/demographic-changes` | Doctor with an active link applies a change directly (remarks required) |
| POST/PATCH | `/patients/:id/demographic-requests`, `/demographic-requests/:id` | Draft demographic changes (remarks and chosen `approverDoctorId` required) |
| POST | `/demographic-requests/:id/submit` | Submit for approval |
| GET | `/approvals/demographics` | Doctor inbox |
| POST | `/demographic-requests/:id/approve` / `deny` | Doctor decision |
| GET/POST/PATCH | `/icd10`, `/icd10/:id` | Search / maintain catalogue |
| GET | `/icd10/:id/history` | Change timeline |
| GET/POST | `/patients/:id/medical-history`, `PATCH /medical-history/:id` | Doctor-only history |
| GET | `/medical-history/:id/history` | History item change log |
| GET/POST | `/patients/:id/clinical-records`, `GET/PATCH /clinical-records/:id` | Doctor-only encounters |
| POST | `/clinical-records/:id/sign`, `/clinical-records/:id/amendments` | Sign / amend |
| GET | `/audit-logs?practiceId=` | Permission-scoped audit search (plan §7) |

Authorization is enforced on every practice-scoped route via membership and doctor-patient relationship checks. Medical history and clinical records additionally require an active doctor–patient relationship (`doctor_only`). Audit search scope: doctors see the practice log; staff see only their own actions.

Code: `api/src/`.