---
type: Reference
title: Known issues (agents & QA)
description: Cross-cutting UI/API traps while verifying Phases 1–4
timestamp: 2026-12-29
---

# Known issues

| Issue | Workaround |
| --- | --- |
| Invitation email not sent | Copy the dev **accept token** from the toast. **Resend** issues a new token. |
| Email verification stubbed | Accounts are marked verified on register; no inbox step. |
| Select a practice | Patient, audit, and approval flows need the **practice switcher** in the header. |
| Approvals | Doctors review demographic requests. Staff accept or decline practice invitations. |
| Practices | Open the circle in the top bar, then the **Practices** tab. It is not in the left navbar. |
| ICD-10 official codes | Run `npm run db:seed-icd10` for sample WHO rows. |
| Register defaults to Patient | Choose **Doctor** or **Staff** under **Account type** (first field) for clinic accounts; patients get an empty sidebar and a welcome message. |
| Account profile | Open the circle in the top bar. **Edit** is a pop-up on `/app/account`. Email cannot be changed there. Hover the profile circle to see **Change profile image**, then tap it to open **Profile picture**. Clicking outside that pop-up closes it. On a phone the profile **Log trail** opens from the history button. |
| Take a photo | The camera needs HTTPS or localhost and browser permission. Without a camera the pop-up shows **No camera detected**; use **Upload new photo** instead. |
| Patient portal link | Patient accounts are not linked to clinic patient records yet. |

Update when you confirm new browser traps.