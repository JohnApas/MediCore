# Multiple roles per staff membership

**Status:** Approved and implemented, 2026-12-28

## Intent

Small clinics often have one person who covers more than one job, for example a
pharmacist who also handles the front desk. Until now a practice membership held
exactly one role, so the doctor had to pick one and the person lost whatever the
other role allowed. A team member can now hold one or more roles in a practice,
and they can do anything any of those roles allows.

## Goals

- A doctor can invite someone with one or more roles.
- A doctor can change an existing member's roles later.
- Permission checks treat a person as allowed when any of their roles is allowed.
- Existing single-role memberships and invitations keep their role.

## Non-goals

- New roles, or new module permissions beyond the existing demographics rule.
- Showing roles in the top bar. It stays unchanged.
- Recording who assigned each role and when.

## Decisions

### Storage

A Postgres `text[]` on the existing rows: `practice_staff_memberships.roles` and
`practice_invitations.intended_roles`. A person still has one membership per
practice, so the `practice_staff_unique` index, status changes (suspend, revoke),
and audit stay the same.

A separate roles table was the alternative. It is not needed until roles carry
their own data, such as who assigned them and when.

### Rules

- At least one role, no duplicates.
- Values must be in `PRACTICE_STAFF_ROLE_VALUES`.
- The API stores roles in that fixed order (`normalizeRoles`), so
  `["pharmacist", "secretary"]` is saved as `["secretary", "pharmacist"]`.

### Permissions

`hasAnyStaffRole(access, [...roles])` in `api/src/lib/permissions.ts` is the one
helper module checks call. It returns false unless the user is active staff in
the practice. `canProposeDemographicChanges` uses it with secretary, nurse, and
encoder, so Pharmacist plus Secretary can propose demographic changes and
Pharmacist alone cannot.

### API shape

No compatibility layer for the old single-role fields. The only callers are this
app and the smoke scripts.

- Invite body: `intendedRoles: string[]`.
- Invitation lists return `intendedRoles`.
- Accepting an invitation copies `intendedRoles` into the membership's `roles`.
- `PATCH /staff-memberships/:id` takes `roles?: string[]`.
- The staff list and `/auth/me` `staffMemberships[]` return `roles`.
- Audit old and new values record `roles`.

### UI

- Invite form: four role checkboxes instead of the dropdown. Secretary is ticked
  by default. Submitting with none ticked shows "Select at least one role".
- Team members: each row shows the role labels (for example
  "Secretary, Pharmacist"). For doctors, clicking a member's row (or pressing
  Enter or Space on it) opens the Edit roles pop-up. Revoked members' rows are
  not clickable, and the Suspend, Reactivate, and Revoke buttons do not open it.
- Edit roles pop-up: checkboxes plus Cancel and Save, both solid. Save is
  disabled until at least one role is ticked.

### Migration

`db:push` cannot convert a `varchar` column into an array without losing data.
`npm run db:migrate-staff-roles` (`api/src/db/migrate-staff-roles.ts`) runs once
in a transaction: add the array column, fill it with `array[old_value]`, set it to
NOT NULL, drop the old column. Steps that are already done are skipped, so running
it twice is safe. Run it before `db:push` on any database created before
2026-12-28.

## Left to the builder

Future module checks (pharmacy, nursing) should call `hasAnyStaffRole` rather
than comparing a single role.
