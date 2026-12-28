---
type: ERP Module Guide
title: Practices & staff
description: Create practices, settings, invites, and staff directory
resource: http://localhost:5173/app/practices
source: src/app/practices/
timestamp: 2026-12-28
---

# Practices & staff

## Pages

| URL | Purpose |
| --- | --- |
| `/app/practices` | List practices. Doctors: **New practice** opens the create pop-up; clicking a practice card opens its settings pop-up (name, timezone, status); **Log trail** on the right. Staff: practices on the left, **Practice invitations** (accept / decline) on the right with **Log trail** below it |
| `/app/practices/:id/staff` | Invite, resend or cancel open invitations, edit roles, suspend, or revoke staff. Doctors also see a **Log trail** for just this practice: on wide screens it sits right of **Open invitations**; on medium screens it moves right of **Invite staff** with **Open invitations** below the invite form; on tablet-width screens it is a narrow right-hand column that stays in view while **Invite staff**, **Open invitations**, and **Team members** scroll past on the left; on phones the card is replaced by a history icon next to the **Staff** title that opens the log in a pop-up. The back arrow before the title (labelled **Back** on hover) returns to the list |

## Flow

1. Doctor registers with license → **New practice** on the list → fill in the **Create practice** pop-up.
2. To change a practice's name, timezone, or status, click its card → **Practice settings** pop-up → **Save settings**. An inactive practice shows a red **inactive** badge on its card and "(inactive)" in the header switcher. While it is inactive, staff see a red notice and can only view: **Register patient**, **Edit demographics**, and **Link doctor** are hidden for them. Doctors can still work in it and set it back to Active.
3. **Manage staff** → invite staff account email and tick one or more roles (Secretary is ticked by default; no outbound email). Open invitations can be resent to extend expiry. **Open invitations** loads ten at a time and scrolls inside its card; **Team members** also scrolls inside its card, loading twenty at a time and fetching more as you near the bottom. You can't invite the same email again while an open invitation for it already includes one of the chosen roles (resend or cancel that one instead). If the person is already on the team, an **Already on the team** pop-up appears; click **Edit roles** to change their roles instead.
4. Click a team member's row to open **Edit roles**, a pop-up with the role checkboxes; tick at least one and **Save**. Revoked members' rows don't open it. Or confirm **Suspend** / **Revoke**. Suspended members can be reactivated. A suspended staff member still sees the practice (red **you are suspended** badge, "(suspended)" in the header switcher) but can't open patients, register patients, edit anything, or view audit and ICD-10 pages for it — those pages show a red notice instead. Revoked members no longer see the practice at all. A member can do anything any of their roles allows.
5. Staff registers with the same email → **Practices** (`/app/practices`) → **Practice invitations** card on the right (below the practice list on small screens) → **Accept** or **Decline**. Accepting makes that practice the active one. The old `/app/invitations` URL redirects here.
6. Switch practice in the header before patients or approvals.

## Log trail

The **Log trail** card on `/app/practices` lists, newest first, one sentence per action with who did it, the practice, and the date and time — e.g. "Dr. Ana Reyes changed Maria Santos's roles from Secretary to Secretary, Nurse · Sampaguita Clinic · Dec 28, 2026, 6:23 PM". It covers creating a practice, practice settings changes, invitations (sent, resent, cancelled, accepted, declined), and team member role changes, suspensions, revocations, and reactivations.

- **Doctors** see every entry for practices where they are an active doctor.
- **Staff** see only their own actions (invitations they accepted or declined).

The list scrolls inside the card and loads older entries automatically when you reach the bottom. Staff with more than three pending invitations see three at a time in **Practice invitations** and scroll inside the card for the rest; invitations load ten at a time, and the next batch loads automatically as you near the bottom. On tablet-width screens (768–1023px) they form a narrow right-hand column that stays in view while the practice list scrolls; on phones the **Log trail** card is hidden and a history icon next to the page actions opens it in a pop-up (staff still see **Practice invitations** below the practice list).