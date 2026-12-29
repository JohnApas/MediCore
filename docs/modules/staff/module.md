---
module: staff
status: Implemented
last_reviewed: 2026-12-29
source: api/src/routes/staff.ts, src/app/practices/PracticeStaffPage.tsx, src/app/practices/EditStaffRolesDialog.tsx, src/app/practices/PendingInvitationsCard.tsx
---

# Staff memberships

## Purpose & scope

Invite staff to a practice, accept invitations, list directory, change roles/status. One staff user may hold **multiple practice memberships**, and each membership holds **one or more roles** (design: [multi-role staff](../../design/2026-12-28-multi-role-staff-design.md)).

**UI:** [docs/usage/practices/practices.md](../../usage/practices/practices.md) (staff section)

## Workflows

### Roles (per practice)

| Role value | Label |
| --- | --- |
| `secretary` | Secretary |
| `nurse` | Nurse |
| `pharmacist` | Pharmacist |
| `encoder` | Encoder |

Constants: `practice-staff-roles.ts` (UI + `api/src/lib/practice-staff-roles.ts`).

Role lists are stored de-duplicated in the table order above, so
`["pharmacist", "secretary"]` is saved and returned as `["secretary", "pharmacist"]`.

Register with account type **`staff`** — see [authentication module](../authentication/module.md).

### Invite

1. Doctor on **Practice staff** → staff account email + one or more role checkboxes (Secretary ticked by default; no outbound email).
2. `POST /practices/:practiceId/invitations` with `{ email, intendedRoles: string[] }` (at least one) — stored by email; staff sees it in-app when signed in with that email.
3. Open invitations: `GET /practices/:practiceId/invitations?limit=&cursor=` (doctor-only),
   newest first, `limit` 1–50 (default 10; larger → 400), `cursor` = previous page's
   `nextCursor` (an invitation id in this practice; `(created_at, id)` keyset, indexed by
   `practice_invitations_practice_created_idx`). The **Open invitations** card scrolls
   inside itself and loads the next 10 near the bottom.
4. Resend extends expiry: `POST .../invitations/:id/resend`.
5. Cancel withdraws an open invitation: `POST .../invitations/:id/cancel` (doctor-only,
   confirmation in the UI). Sets `revoked_at`, so the invite leaves the open list and the
   staff user can no longer accept it. Audited as `cancelled`. The doctor may invite the
   same email again.
6. Duplicate guard (409): the invite is refused when the email belongs to someone already
   on the team (`active` or `suspended` membership — code `already_member`) or when an open
   invitation for that email already includes any of the chosen roles (code
   `duplicate_invitation`; expired-but-open invitations count — resend them instead).
   Revoked members may be invited again. On `already_member` the UI shows an
   **Already on the team** pop-up whose **Edit roles** button opens that member's Edit roles pop-up.

### Change roles

Doctor clicks a team member's row (or focuses it and presses Enter or Space) to open
**Edit roles**. Revoked members' rows are not clickable, and the Suspend, Reactivate,
and Revoke buttons don't open it. The pop-up
lists the four roles as checkboxes; **Save** stays disabled until at least one is ticked.
Saving sends `PATCH /staff-memberships/:id` with `{ roles: string[] }`. Audited as
`updated` with old and new `roles`.

### Suspend / revoke

Doctor uses the staff page. `PATCH /staff-memberships/:id` with `status` (`active`, `suspended`, `revoked`). Suspend and revoke ask for confirmation in the UI.

**Suspended** staff lose patient access just like revoked staff: every practice-scoped
route (`assertPracticeAccess`) returns 403 `staff_suspended` — no patient list, details,
registration, demographic requests, audit, or practice-scoped ICD-10 search. Unlike
revoked staff, the practice stays in their `GET /practices` list with
`accessStatus: "suspended"`, shows a red **you are suspended** badge and "(suspended)" in
the header switcher, and practice-scoped pages are replaced by a red notice. Reactivating
restores access.

### Accept / decline (staff)

1. Staff signs in with the invited email → **Approvals** in the top bar → invitation list
   (`PendingInvitationsCard` inside `StaffApprovalsModal`). `/app/invitations` and
   `/app/invite/accept` open that modal. Accepting makes the joined practice active.
   Invitations are not shown on the Practices tab. An empty staff Approvals inbox
   uses the same inbox icon and **Inbox is clear.** line as doctor Approvals.
2. `GET /invitations/mine?limit=&cursor=` lists open (not accepted, not revoked, not
   expired) invites for their account email, newest first, one page at a time —
   `limit` 1–50 (default 10; larger → 400), `cursor` = previous page's `nextCursor`
   (an invitation id; the server compares `(created_at, id)` against that row so no
   invite is skipped or repeated). Indexed by `practice_invitations_email_created_idx`.
   The card shows three at a time and loads the next page as the staff member scrolls.
3. `POST /invitations/:id/accept` or `POST /invitations/:id/decline` → membership created (its `roles` copied from the invitation's `intendedRoles`) or invitation revoked.

Legacy token accept (`POST /invitations/accept`) remains for older scripts; product UI does not surface tokens.

### Revoke / suspend

`PATCH /staff-memberships/:id` with `status: revoked | suspended` — doctor-only, audited.

Revoked members fail `assertPracticeAccess` even if session cookie remains.

## Business rules

- Only doctors invite or change memberships.
- No invite for someone already on the team (active or suspended); change their roles instead.
- No second open invitation for the same email that shares a role with an existing open one.
- Staff of an **inactive** practice are read-only (see [practices module](../practices/module.md#business-rules)).
- A membership has one or more roles (no duplicates, values from the role table). Effective 2026-12-28; previously exactly one.
- A staff member may do anything **any** of their roles allows. API checks call `hasAnyStaffRole(access, [...roles])` in `api/src/lib/permissions.ts`.

## Data model

`practice_staff_memberships.roles text[]` and `practice_invitations.intended_roles text[]`
(both NOT NULL). One membership row per person per practice (`practice_staff_unique`).
The team list pages newest-joined first on `(created_at, id)` via
`practice_staff_practice_created_idx`; the **Team members** card scrolls inside itself
(max 32rem), loads 20 at a time, and fetches more near the bottom. The **Already on the team** pop-up looks the member up
with `?email=` because they may not be on a loaded page.
Older databases: run `npm run db:migrate-staff-roles` before `db:push` — see
[database README](../../database/README.md).

## API

| Method | Path | Body / response |
| --- | --- | --- |
| GET | `/practices/:practiceId/staff?limit=&cursor=&email=` | `staff[]` with `roles: string[]`, `nextCursor`; default 20, max 50; optional exact `email` filter |
| GET | `/practices/:practiceId/invitations?limit=&cursor=` | `invitations[]` with `intendedRoles: string[]`, `nextCursor`; default 10, max 50 |
| POST | `/practices/:practiceId/invitations` | `{ email, intendedRoles: string[] }` (min 1); 409 `already_member` / `duplicate_invitation` |
| POST | `/practices/:practiceId/invitations/:id/resend` | — |
| POST | `/practices/:practiceId/invitations/:id/cancel` | — |
| GET | `/invitations/mine?limit=&cursor=` | `invitations[]` with `intendedRoles: string[]`, `nextCursor` (null on last page) |
| POST | `/invitations/:id/accept` | `membership` with `roles` |
| POST | `/invitations/:id/decline` | — |
| POST | `/invitations/accept` (token; legacy) | `{ token }` |
| PATCH | `/staff-memberships/:id` | `{ roles?: string[] (min 1), status? }` |

`GET /auth/me` returns `staffMemberships[]` with `roles: string[]`.

## Permissions

Invite/resend/cancel/patch: doctor in practice. Staff list: any practice member.

## Integrations

- **Authentication** — staff account type vs practice roles.
- **Demographics** — may propose when any role is secretary, nurse, or encoder (Pharmacist alone may not; Pharmacist plus Secretary may).

## Troubleshooting

Invitation fails: email must match registered staff user. Staff must register or sign in with the exact invited email.

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Invite + accept |
| `npm run smoke:negatives` | Duplicate invites refused; suspended staff see the practice but no patients; revoked staff denied |
| `npm run test:api` | `hasAnyStaffRole`, role-list validation, ordering and overlap, multi-role demographics allowlist |

## Implementation notes

- `api/src/routes/staff.ts`
- `api/src/lib/practice-staff-roles.ts` — `practiceStaffRolesSchema`, `normalizeRoles`
- `src/app/practices/EditStaffRolesDialog.tsx` — Edit roles pop-up and shared role checkboxes
- `src/components/organisms/staff-approvals-modal.tsx` — staff Approvals modal for pending invitations