# Account, practices, dashboard, and staff approvals

**Status:** Implemented, 2026-12-29.

## Intent

Doctors and staff currently land on Practices after sign-in, and Practices is a
left-sidebar item. The name in the top bar already opens Account. Practices
belongs with Account, under that name. Sign-in should land on a Dashboard.
Staff invitations should live in Approvals, next to the work staff already
treat as incoming items, and staff need an Approvals control of their own.

## Goals

- After sign-in or register, a doctor or staff member lands on Dashboard.
- Dashboard sits on the left navbar for doctors and staff, above Patients.
- Dashboard for now shows the same welcome card patients already see, including
  the line "We're glad you're here. Your health journey with Medicore starts now."
- Clicking the name in the top bar opens Account first.
- That page has Account and Practices tabs. Switching tabs stays on the same
  page chrome and feels immediate.
- Practices is removed from the left navbar.
- The Practices tab keeps the current practice list, create and settings
  pop-ups, Manage staff, and log trail.
- Staff no longer see Practice invitations on the Practices tab.
- Manage staff still opens the current staff page for that practice, with the
  same layout.
- Back on the staff page returns to the Account and Practices page with the
  Practices tab selected.
- Staff get an Approvals control in the top bar. Pending invites are accepted
  or declined there.

## Non-goals

- New dashboard widgets, counts, or shortcuts.
- Changing invitation, practice, or demographic-approval APIs.
- Changing patient Dashboard, Appointments, Results, or the patient sidebar.
- Showing demographic approval requests to staff.
- Showing staff invitations in the doctor's Approvals inbox.
- Redesigning Account profile fields.

## Constraints

- Brand colors, solid buttons, and existing shell patterns stay as in
  `AGENTS.md`.
- No new npm packages. Framer Motion is already in the app.
- Authorization stays on the API. Hiding a nav item is not a security change.
- Invitation accept and decline keep the current endpoints and toasts.
- Staff Approvals must work when the header shows "No practice". Invites belong
  to the signed-in email, not the active practice.

## Current state

- `/app` redirects doctors and staff to `/app/practices`.
- The left navbar lists Practices, then Patients. ICD-10 and Audit sit at the
  bottom.
- The name in the top bar links to `/app/settings`, which shows Account profile
  fields only.
- Doctors have a clipboard Approvals button that opens a modal of demographic
  requests for the active practice. Staff do not see that button.
- Staff invitations are a card on `/app/practices`. `/app/invitations` and
  `/app/invite/accept` redirect there.
- The staff page Back arrow goes to `/app/practices`.
- Patients already use `/app/dashboard` and `PatientWelcome`. Doctors and staff
  who open `/app/dashboard` are redirected away, because that path is treated
  as a patient page.

## Decisions

### Landing and navbar

`/app` sends doctors and staff to `/app/dashboard`. The clinic Dashboard reuses
`PatientWelcome` with the signed-in person's name. The left navbar for doctors
and staff is Dashboard, then Patients. Practices is gone from that list.
Collapsed sidebar uses a Dashboard icon and tooltip, same pattern as Patients.

Patients keep their current landing, sidebar, and welcome card.

This is a builder call on the route: doctors, staff, and patients share
`/app/dashboard`. The shell stops treating that path as patient-only. Doctors
and staff who open Appointments or Results still get sent back to `/app`.

### Account and Practices tabs

Clicking the name opens `/app/account` with the Account tab selected.

The same tabbed page is used for Practices. The Practices tab is `/app/practices`,
so existing links, bookmarks, and the staff-page Back arrow still work. Back
from Manage staff goes to `/app/practices`, which now shows the tabs with
Practices selected.

Switching tabs changes the URL and swaps the panel under a shared heading and
tab list. The app shell stays mounted. A short fade is fine if the user has
not asked for reduced motion. Keyboard users can move between tabs.

Account keeps the current profile card. Practices keeps the current list
layout, minus the staff invitations card. Log trail stays on the Practices
tab. Staff with no memberships still see the empty-state card; the copy points
them to Approvals to accept an invite.

`/app/practices/new` and `/app/practices/:id/settings` still redirect to
`/app/practices`.

Patient accounts are out of this tab change. The shell still sends a patient
who opens `/app/account` to the patient Dashboard, same as today.

### Manage staff

Unchanged except the Back target, which now lands on the Practices tab as
described above.

### Staff Approvals

Staff see the same clipboard Approvals button doctors already have in the top
bar.

For staff, that button opens an Approvals modal whose body is the current
Practice invitations list: practice name, roles, inviter, expiry, Accept, and
Decline. Accept still makes the joined practice active and shows the existing
toast. The list still loads in pages and scrolls. An empty list says there are
no pending invitations.

Staff Approvals does not ask them to pick a practice first.

Doctors keep the current demographic Approvals modal. A user with a doctor
profile is treated as a doctor here, even if they also have staff memberships.

`/app/invitations` and `/app/invite/accept` send a staff member into the app
and open staff Approvals. A doctor hitting those URLs still goes to
`/app/practices`.

This modal split is a builder call. The product requirement is that staff can
open Approvals from the top bar and handle invites there.

## Left to the builder

- Tab markup, selected-tab styling, and the Dashboard icon, as long as they
  match the shell and brand rules.
- Whether staff invitations stay in `PendingInvitationsCard` and are rendered
  from the Approvals modal, or the card is split into list plus chrome.
- How `/app/invitations` opens the staff Approvals modal after redirect.
- Exact empty-state sentence on the Practices tab, as long as it names
  Approvals.
- Documentation updates in the same change: practices, staff, and
  authentication `module.md` files; usage guides for practices, access, and
  known issues; `docs/README.md` design index.

## Success

A doctor signs in, sees Dashboard and the welcome card, opens Account from
their name, switches to Practices, opens Manage staff, and returns to the
Practices tab. A staff member signs in, opens Approvals, accepts an invite,
and does not find invitations on the Practices tab. Patients see no change.
