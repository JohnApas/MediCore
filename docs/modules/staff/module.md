---
module: staff
status: Implemented
last_reviewed: 2026-11-28
source: api/src/routes/staff.ts, src/app/practices/PracticeStaffPage.tsx, src/app/auth/StaffInvitationsPage.tsx
---

# Staff memberships

## Purpose & scope

Invite staff to a practice, accept invitations, list directory, change role/status. One staff user may hold **multiple practice memberships** (one role per membership).

**UI:** [docs/usage/practices/practices.md](../../usage/practices/practices.md) (staff section)

## Workflows

### Roles (per practice)

| `role` | Label |
| --- | --- |
| `secretary` | Secretary |
| `nurse` | Nurse |
| `pharmacist` | Pharmacist |
| `encoder` | Encoder |

Constants: `practice-staff-roles.ts` (UI + `api/src/lib/practice-staff-roles.ts`).

Register with account type **`staff`** — see [authentication module](../authentication/module.md).

### Invite

1. Doctor on **Practice staff** → staff account email + `intendedRole` (no outbound email).
2. `POST /practices/:practiceId/invitations` — stored by email; staff sees it in-app when signed in with that email.
3. Open invitations: `GET /practices/:practiceId/invitations`.
4. Resend extends expiry: `POST .../invitations/:id/resend`.

### Change role / suspend / revoke

Doctor uses the staff page. `PATCH /staff-memberships/:id` with `role` and/or `status` (`active`, `suspended`, `revoked`). Suspend and revoke ask for confirmation in the UI.

### Accept / decline (staff)

1. Staff signs in with the invited email → **Invitations** (`/app/invitations`).
2. `GET /invitations/mine` lists open invites for their account email.
3. `POST /invitations/:id/accept` or `POST /invitations/:id/decline` → membership created or invitation revoked.

Legacy token accept (`POST /invitations/accept`) remains for older scripts; product UI does not surface tokens.

### Revoke / suspend

`PATCH /staff-memberships/:id` with `status: revoked | suspended` — doctor-only, audited.

Revoked members fail `assertPracticeAccess` even if session cookie remains.

## Business rules

- Only doctors invite or change memberships.
- Exactly one role per membership (plan §8).

## Data model

`practice_staff_memberships`, `practice_staff_invitations`.

## API

| Method | Path |
| --- | --- |
| GET | `/practices/:practiceId/staff` |
| GET | `/practices/:practiceId/invitations` |
| POST | `/practices/:practiceId/invitations` |
| POST | `/practices/:practiceId/invitations/:id/resend` |
| GET | `/invitations/mine` |
| POST | `/invitations/:id/accept` |
| POST | `/invitations/:id/decline` |
| POST | `/invitations/accept` (token; legacy) |
| PATCH | `/staff-memberships/:id` |

## Permissions

Invite/patch: doctor in practice. Staff list: any practice member.

## Integrations

- **Authentication** — staff account type vs practice role.
- **Demographics** — staff roles in propose allowlist (not pharmacist).

## Troubleshooting

Invitation fails: email must match registered staff user. Staff must register or sign in with the exact invited email.

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Invite + accept |
| `npm run smoke:negatives` | Revoked staff denied |

## Implementation notes

- `api/src/routes/staff.ts`