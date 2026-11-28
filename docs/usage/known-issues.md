---
type: Reference
title: Known issues (agents & QA)
description: Cross-cutting UI/API traps while verifying Phases 1–4
timestamp: 2026-11-28
---

# Known issues

| Issue | Workaround |
| --- | --- |
| Invitation email not sent | Copy the dev **accept token** from the toast on the Staff page after inviting. |
| Email verification stubbed | Accounts are marked verified on register; no inbox step. |
| Select a practice | Patient and approval flows need the **practice switcher** in the header. |
| Approvals nav | Visible only to users with a **doctor profile**. |
| ICD-10 official codes | Run `npm run db:seed-icd10` for sample WHO rows. |
| Patient portal link | Not implemented yet. |

Update when you confirm new browser traps.