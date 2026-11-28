---
type: ERP Module Guide
title: Practices & staff
description: Create practices, settings, invites, and staff directory
resource: http://localhost:5173/app/practices
source: src/app/practices/
timestamp: 2026-11-28
---

# Practices & staff

## Pages

| URL | Purpose |
| --- | --- |
| `/app/practices` | List practices; links to settings and staff |
| `/app/practices/new` | Create practice (doctor only) |
| `/app/practices/:id/settings` | Name, timezone, status |
| `/app/practices/:id/staff` | Invite, resend, change role, suspend, or revoke staff |

## Flow

1. Doctor registers with license → **New practice** from list.
2. **Manage staff** → invite staff account email + role (no outbound email). Open invitations can be resent to extend expiry.
3. Change a member's role, or confirm **Suspend** / **Revoke**. Suspended members can be reactivated.
4. Staff registers with the same email → sidebar **Invitations** (`/app/invitations`) → **Accept** or **Decline**.
5. Switch practice in the header before patients or approvals.