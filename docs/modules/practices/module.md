---
module: practices
status: Implemented
last_reviewed: 2026-12-29
source: api/src/routes/practices.ts, src/app/practices/, src/stores/practice-store.ts
---

# Practices

## Purpose & scope

Doctor-owned workspaces: create/list practices, settings, practice switcher context, active practice doctors list (link patient UI). Doctors and staff open the list from the **Practices** tab on the Account page (`/app/practices`), reached by clicking the circle in the top bar. After sign-in they land on `/app/dashboard`.

**UI:** [docs/usage/practices/practices.md](../../usage/practices/practices.md)

## Workflows

### Create practice

Doctor opens the **Practices** tab (`/app/practices`) → **New practice** → **Create practice** pop-up →
`POST /api/v1/practices` → owner doctor membership row on create. The new practice
becomes the active practice.

### Switch practice

Client `practice-store` tracks `activePracticeId`; routes require explicit `practiceId` query/body on API calls.

### Settings

Doctor clicks a practice card on `/app/practices` → **Practice settings** pop-up (name,
timezone, status) → `PATCH /api/v1/practices/:practiceId` — doctor access required.
The old `/app/practices/new` and `/app/practices/:id/settings` URLs redirect to the list.

### Log trail

`GET /api/v1/practice-activity?cursor=&limit=` (default 20, max 50 — larger → 400;
`cursor` = previous page's `nextCursor`, the id of the last entry). Pages on
`(occurred_at, id)` descending, so entries sharing a timestamp are never skipped or
repeated; indexed by `audit_practice_occurred_idx` and `audit_actor_occurred_idx`. Reads `audit_logs` rows with `entityType` in `practice`,
`practice_invitation`, `practice_staff_membership`. Visibility: every row for practices
where the caller is an active doctor, plus the caller's own rows (`actorUserId = self`)
anywhere — so staff only ever see their own actions. Each entry returns `actorName`
("Dr. First Last" for doctors), `practiceName`, `occurredAt`, and a server-built
`summary` sentence (`describePracticeActivity` in `api/src/lib/practice-activity.ts`).
A staff member accepting an invitation is the `practice_staff_membership.created` row,
shown as "accepted the invitation and joined …". Reading the log does not write an audit
row. Optional `practiceId` narrows to one practice (the same visibility rules still apply;
invalid UUID → 400). UI: `LogTrailCard` (infinite scroll) on `/app/practices` (all
practices) and on `/app/practices/:id/staff` (doctors, that practice only — right of
**Open invitations** on `xl`, right of **Invite staff** on `lg` with invitations stacked
below the form; on `md` a sticky 20rem right column beside invite, invitations, and team
members; without the practice name on each line). Below `md` both pages hide the card and
show `LogTrailButton` (history icon) that opens the same list in a `ModalDialog`.

### Doctors in practice

`GET /api/v1/practices/:practiceId/doctors` — active doctors for relationship/link UI.

## Business rules

- A user sees only practices where they have an active doctor or staff membership, plus
  practices where their staff membership is **suspended** (`accessStatus: "suspended"` on
  `GET /practices`; every other practice route refuses them with `staff_suspended`).
- Schema supports multiple doctors per practice; MVP UI treats creating doctor as primary owner.
- **Inactive practice = read-only for staff.** Staff keep every read endpoint, but
  their writes return 403 `practice_inactive`: register patient, link doctor
  (`POST /doctor-patient-relationships`), and create / edit / submit demographic
  requests. Enforced by `assertCanMakePracticeChanges` (`api/src/lib/permissions.ts`,
  using `PracticeAccess.practiceActive`). Doctors are unaffected, so they can
  reactivate the practice and keep working. The UI shows a red notice, hides staff
  write buttons, and redirects staff away from the register / link / edit pages
  (`useActivePractice` in `src/hooks/use-active-practice.ts`).

## Data model

`practices`, `practice_doctors`, `practice_staff_memberships`, `practice_invitations`,
`patient_number_sequences`. Columns: [data dictionary](../../database/data-dictionary.md#practices-and-team).

## API

| Method | Path |
| --- | --- |
| GET/POST | `/practices` |
| GET/PATCH | `/practices/:practiceId` |
| GET | `/practices/:practiceId/doctors` |
| GET | `/practice-activity` |

## Permissions

Create: authenticated doctor. List/detail/patch: `assertPracticeAccess` for that practice.

## Integrations

Staff invites, patient directory, and all practice-scoped modules.

## Troubleshooting

Empty practice list: user has no memberships or invitations not accepted. Staff accept invitations from **Approvals**.

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Create practice step |

## Implementation notes

- `api/src/routes/practices.ts`
- FE: `src/stores/practice-store.ts`