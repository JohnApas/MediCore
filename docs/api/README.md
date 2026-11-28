# API conventions

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 1–4 baseline)

## Base URL

- Local API: `http://localhost:3000/api/v1`
- Frontend dev proxies `/api` via Vite to the API.

## Authentication

- Session cookie `medicore_session` (HttpOnly, SameSite=Lax).
- Send credentials on every browser request (`credentials: "include"`).
- Unauthenticated calls to protected routes return `401` with JSON `{ error: { message, code } }`.

## Implemented routes

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | Doctor or staff self-registration |
| POST | `/auth/login` | Sets session cookie |
| POST | `/auth/logout` | Clears session |
| GET | `/auth/me` | Account, memberships, doctor profile |
| GET | `/auth/session-check` | `{ authenticated: boolean }` |
| POST | `/auth/doctor-profile` | Late doctor onboarding |
| GET/POST | `/practices` | List / create (doctor) |
| GET/PATCH | `/practices/:practiceId` | Practice detail / settings |
| GET | `/practices/:practiceId/doctors` | Active doctors (link patient UI) |
| GET | `/practices/:practiceId/staff` | Staff directory |
| POST | `/practices/:practiceId/invitations` | Invite staff |
| POST | `/invitations/accept` | Accept invite token |
| PATCH | `/staff-memberships/:id` | Role/status changes (audited) |
| GET/POST | `/practices/:practiceId/patients` | Directory / register |
| GET | `/practices/:practiceId/patients/duplicate-candidates` | Duplicate review |
| GET | `/patients/:patientId?practiceId=` | Overview (practice-scoped) |
| POST | `/doctor-patient-relationships` | Link doctor + patient |
| POST | `/doctor-patient-relationships/:id/end` | End relationship |
| POST/PATCH | `/patients/:id/demographic-requests`, `/demographic-requests/:id` | Draft demographic changes |
| POST | `/demographic-requests/:id/submit` | Submit for approval |
| GET | `/approvals/demographics` | Doctor inbox |
| POST | `/demographic-requests/:id/approve` / `deny` | Doctor decision |
| GET/POST/PATCH | `/icd10`, `/icd10/:id` | Search / maintain catalogue |
| GET | `/icd10/:id/history` | Change timeline |

Authorization is enforced on every practice-scoped route via membership and doctor-patient relationship checks.

Code: `api/src/`.