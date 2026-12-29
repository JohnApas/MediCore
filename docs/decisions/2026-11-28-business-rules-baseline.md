# Business rules baseline (plan §8)

**Status:** Accepted for initial pilot  
**Last updated:** 2026-11-28

This records the **recommended initial behavior** from
[archived implementation plan](../archive/MEDICORE-implementation-plan.md) §8
so agents do not re-litigate defaults on every task.

## User and relationships

| Question | Initial behavior |
| --- | --- |
| Doctor in multiple practices | Allowed (schema + UI list practices) |
| Multiple doctors per practice | Schema supports; UI treats practice owner doctor as primary |
| Staff roles per practice | One or more roles per `practice_staff_membership`; permissions come from any role (effective 2026-12-28) |
| Staff patient directory | Full practice directory when membership is active |
| Who creates doctor–patient link | Doctor (staff register patients; doctor links care) |
| Duplicate patients | Manual review; duplicate hints at registration only |

## Demographics

| Rule | Behavior |
| --- | --- |
| Approval scope | Staff changes use draft → submit → doctor approve/deny. A doctor with an active link to the patient applies changes directly (2026-12-28, [design](../design/2026-12-28-direct-doctor-demographic-edits-design.md)) |
| Remarks | Required on every demographic change, doctor or staff (2026-12-28) |
| Self-approval | Staff cannot approve; doctors use assigned-approver rules |
| Multi-doctor patients | Staff choose the approver from doctors of the current practice who are actively linked to the patient, primary or not (2026-12-28; was: system assigned the primary doctor) |
| Membership revoked | Requests are not auto-cancelled in MVP (documented gap) |

## ICD-10

| Rule | Behavior |
| --- | --- |
| Official catalogue | Versioned seed data; official rows read-only |
| Custom codes | Doctors may create labelled local codes |
| Shared vs practice | Custom codes are practice-scoped in API |
| Admin review | Not required in MVP |

## Clinical data

| Rule | Behavior |
| --- | --- |
| Medical history / records | Doctor-only (API enforces; staff/patient denied) |
| Clinical record visibility | Doctors with active relationship in practice |
| Cross-doctor sharing | Denied unless same practice relationship scope |
| Signed record edits | Amendments only; drafts editable by authoring doctor |

## Audit visibility

| Rule | Behavior |
| --- | --- |
| Practice audit search | Doctors: full practice; staff: own actions only (`GET /audit-logs`) |

## Open items (post-pilot)

- Email verification and invitation delivery
- Audit search UI for practice admins
- Amendment policy: any practice doctor vs authoring doctor only (see
  `docs/modules/clinical-records/module.md` § Permissions)