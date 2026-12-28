---
module: demographics
status: Implemented
last_reviewed: 2026-12-28
source: api/src/routes/demographics.ts, api/src/routes/approvals.ts, src/app/patients/, src/app/approvals/
---

# Demographics (approval workflow)

## Purpose & scope

Staff and doctors propose patient demographic edits; assigned doctors approve or deny.
Approved values become a new row in `patient_demographics_versions` and update
`patient_profiles.current_demographics_version_id`.

**In scope:** draft → submit → approve/deny, stale-base protection, audit events.  
**Out of scope:** patient self-service portal, per-field risk-tiered approval.  
**UI:** [docs/usage/demographics/demographics.md](../../usage/demographics/demographics.md)

## Workflows

### State machine

```text
draft → for_approval → approved | denied
```

Denied/approved requests are immutable; open a new request to retry.

| Actor | Create/edit draft | Submit | Approve/deny |
| --- | --- | --- | --- |
| Doctor (in practice) | Yes | Yes | Assigned doctor only |
| Secretary, nurse, encoder | Yes | Yes | No |
| Pharmacist | No | No | No |

Staff with several roles are allowed when **any** role is allowed
(`hasAnyStaffRole` in `canProposeDemographicChanges`): Pharmacist plus Secretary may
propose; Pharmacist alone may not.

**Propose**

1. User opens patient → **Edit demographics** (active practice).
2. Form prefilled from current approved snapshot.
3. **Save draft** — `POST/ PATCH` stores `proposed_values`, `base_demographics_version_id`, line items.
4. **Submit** — `POST .../submit?practiceId=` → `for_approval`.

**Assigned approver:** primary doctor–patient relationship in the practice, else first active link (`resolveApproverDoctorId`).

**Approve / deny**

1. Assigned doctor opens **Approvals** for the practice.
2. Inbox lists `for_approval`; **stale** when live `current_demographics_version_id` ≠ request base.
3. **Approve** — transaction: new demographics version, profile pointer, `persons` name/suffix/date of birth synced from the new version, request `approved`, audit.
4. **Deny** — reason required; snapshot unchanged.

Approve blocked on stale base (`409 stale_base_version`). Staff cannot approve own submissions.

## Business rules

- All field changes use the same approval workflow (plan §8 baseline).
- Allowlisted fields only — see **Permissions**.
- Validations run API-side (`assertAllowedDemographicPatch`, Zod). UI mirrors allowlist.
- Concurrent submit/approve guarded with status checks in transactions.

## Data model

| Entity | Role |
| --- | --- |
| `patient_demographic_change_requests` | Request header, status, approver, snapshots |
| `patient_demographic_change_items` | Per-field old/new |
| `patient_demographics_versions` | Versioned approved snapshots (source of truth) |
| `persons` | Kept in sync on approve: name, suffix, date of birth |
| `audit_logs` | `entity_type` = `demographic_request` |

Column detail: [data dictionary](../../database/data-dictionary.md#patients-and-demographics).
Lifecycle and rows written: [data flows](../../database/data-flows.md#demographic-changes).

## API

Base `/api/v1`. Global conventions: [docs/api/README.md](../../api/README.md).

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/patients/:patientId/demographic-requests` | Create draft |
| PATCH | `/demographic-requests/:id` | Update draft (creator only) |
| POST | `/demographic-requests/:id/submit?practiceId=` | Submit |
| GET | `/approvals/demographics?practiceId=` | Doctor inbox |
| POST | `/demographic-requests/:id/approve` / `deny` | Doctor decision |

Common errors: `field_not_allowed`, `no_changes`, `stale_base_version`, `self_approval`, `forbidden`.

Pure lifecycle rules: `api/src/lib/demographic-policy.ts`.

## Permissions

Server enforcement via `canProposeDemographicChanges`, `canViewPatientInPractice`, assigned approver checks.

Editable JSON keys: `firstName`, `middleName`, `lastName`, `suffix`, `dateOfBirth`, `mobileNumber`, `email`, `addressLine1`, `cityMunicipality`, `province`, `countryCode` (`DEMOGRAPHIC_FIELDS` in `api/src/lib/demographics.ts`).

## Integrations

- **Patients** — registration creates version 1; overview reads current snapshot.
- **Audit** — all state transitions call `writeAudit`.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Approve returns 409 | Demographics changed after draft base | Reconcile in UI; staff creates new request |
| Pharmacist cannot edit | No role in propose allowlist | Expected; a doctor can add Secretary, Nurse, or Encoder by clicking the member's row on the Staff page (**Edit roles**) |
| Empty inbox | Not assigned approver or wrong practice | Check `assigned_approver_doctor_id` |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run test:api` — `demographics.policy.test.ts` | Allowlist, change detection |
| `npm run test:api` — `permissions.policy.test.ts` | Propose + approval status policy |
| `npm run smoke` | Draft → submit → approve E2E |
| `npm run smoke:negatives` | Double approve, tampered `practiceId` |

## Implementation notes

- Routes: `api/src/routes/demographics.ts`, `api/src/routes/approvals.ts`.
- Approval transaction must stay atomic with version insert + audit (plan §13).