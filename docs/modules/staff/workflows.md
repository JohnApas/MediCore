# Staff workflows

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 1 baseline)

## Practice staff roles

Roles apply **per practice membership**, not at self-registration.

| Role (`intendedRole` / membership `role`) | Label |
| --- | --- |
| `secretary` | Secretary |
| `nurse` | Nurse |
| `pharmacist` | Pharmacist |
| `encoder` | Encoder |

**Source of truth (UI):** `src/utilities/constants/practice-staff-roles.ts`  
**API mirror:** `api/src/lib/practice-staff-roles.ts`

Staff users register with account type **`staff`** ([authentication workflows](../authentication/workflows.md)); the doctor sets `intendedRole` when sending an invitation.

## Invite staff

**UI:** `PracticeStaffPage`  
**API:** `POST /api/v1/practices/:practiceId/invitations`

1. Doctor selects practice, enters invitee email and role.
2. API stores hashed invitation token; in dev, plain token may be returned for manual accept.
3. Invitee must register (or already have) a **staff** account with that email.

## Accept invitation

**UI:** `AcceptInvitePage` (`/app/invite/accept`)  
**API:** `POST /api/v1/invitations/accept`

1. User signs in with invited email.
2. User pastes invitation token.
3. API creates `practice_staff_memberships` with `intendedRole`.

## Revoke

**API:** `PATCH /api/v1/staff-memberships/:membershipId` with `{ status: "revoked" }`

Doctor-only; audited.