# Implementation plan: account, practices, dashboard, and staff approvals

From [2026-12-29-account-practices-dashboard-design.md](2026-12-29-account-practices-dashboard-design.md). No API changes.

## 1. Landing and shell

- `src/app/router.tsx`: `/app` index redirects to `/app/dashboard`.
- `src/app/shell/AppShell.tsx`: doctors and staff may stay on `/app/dashboard`. Appointments and Results stay patient-only. Left navbar for doctors and staff is Dashboard, then Patients. Practices leaves the sidebar. Collapsed sidebar uses a Dashboard icon.
- Dashboard page stays `PatientDashboardPage` / `PatientWelcome` for every account type.

## 2. Account and Practices tabs

- New layout `src/app/settings/AccountPracticesLayout.tsx` wraps `/app/account` and `/app/practices`.
- Tabs are links: Account → `/app/account`, Practices → `/app/practices`. Shared chrome, URL change, short fade unless reduced motion. Arrow keys move between tabs.
- Clicking the top-bar name goes to `/app/account`. `/app/settings` redirects there.
- `AccountSettingsPage` keeps the profile card.
- `PracticeListPage` drops `PendingInvitationsCard`. Staff empty-state copy names Approvals. Log trail stays. After invitations leave, staff use the same log-trail placement as doctors (card on wide screens, history button on phones).
- Manage staff Back stays `/app/practices`, which now shows the Practices tab.

## 3. Staff Approvals

- Top-bar Approvals button shows for doctors and staff.
- Doctors keep `ApprovalsModal`.
- Staff open `StaffApprovalsModal`, which renders the existing invitation list without requiring a practice.
- `PendingInvitationsCard` gains an embedded mode for the modal.
- `/app/invitations` and `/app/invite/accept` send staff to `/app/dashboard?approvals=1`, which opens the staff modal. Doctors still go to `/app/practices`.

## 4. Docs

Update practices, staff, authentication, and audit module docs; usage practices, `00-access.md`, `known-issues.md`; `docs/README.md` design index. Mark the design Implemented when the UI is in.

## 5. Verify

`npm run typecheck` and `npm run build`. Browser: doctor sign-in → Dashboard → name → Account → Practices → Manage staff → Back. Staff sign-in → Approvals → invitations. Patient Dashboard unchanged.
