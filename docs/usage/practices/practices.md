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
| `/app/practices/:id/staff` | Invite and revoke staff |

## Flow

1. Doctor registers with license → **New practice** from list.
2. **Manage staff** → invite email + role → toast shows dev accept token.
3. Staff registers with same email → **Account** → accept token at `/app/invite/accept`.
4. Switch practice in header before patients or approvals.