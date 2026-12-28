# MVP delivery and pre-development decisions (plan §11–§12)

**Status:** Accepted for initial pilot (amended 2026-12-28: basic patient accounts)  
**Last updated:** 2026-12-28

Authoritative workflow defaults remain in
[`2026-11-28-business-rules-baseline.md`](2026-11-28-business-rules-baseline.md).

## Delivery order (plan §11)

Implemented through Phase 7 engineering gates:

1. Foundation and authorization  
2. Accounts, practices, staff  
3. Patients and doctor–patient links  
4. Demographic approval  
5. ICD-10 catalogue + change logs  
6. Doctor-only medical history  
7. Doctor-only clinical records  
8. Security hardening and pilot readiness  

## MVP boundary (included)

Patient/doctor/staff auth, practices, invites, patient directory, demographics approval,
ICD-10 search + local codes, medical history, clinical records with sign/amend
protection, append-only audit writes + scoped audit search, practice-scoped
authorization.

**Patient accounts (added 2026-12-28):** patients can self-register (Patient is the
default account type on `/register`) and sign in. At `/app` they get the same
app layout as other roles, with an empty sidebar (MEDICORE header only), no
practice switcher, and a centered welcome card with their name. The API blocks them from
every clinic route (`403 patient_forbidden`). See
[authentication module](../modules/authentication/module.md).

## MVP boundary (excluded)

Patient portal features beyond the welcome page (linking an account to a clinic
patient record, self-service demographics, viewing records), pharmacy dispensing,
billing, scheduling automation, lab integrations, multi-branch enterprise admin —
schema may reserve extension points.

## §12 decisions (confirmed defaults)

| # | Topic | Initial behavior |
| --- | --- | --- |
| 1 | Practice model | Schema supports multiple doctors; UI treats owner doctor as primary |
| 2 | Staff roles | One or more roles per `practice_staff_membership`; permissions come from any role (effective 2026-12-28, see [design](../design/2026-12-28-multi-role-staff-design.md)) |
| 3 | Patient directory | Full practice directory for authorized staff |
| 4 | Patient creation | Staff and doctors may register patients |
| 5 | Approval ownership | Approver doctor assigned per practice request |
| 6 | Clinical visibility | Doctor with active relationship in practice; no cross-doctor sharing by default |
| 7 | ICD-10 | Official seed read-only; custom codes doctor-managed (practice usage) |
| 8 | Patient portal | Patient accounts + welcome page in MVP (2026-12-28); record linking and self-service later, same approval pattern |

Revisit via ADR before changing any row in production.