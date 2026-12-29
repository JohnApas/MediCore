---
module: demographics
status: Implemented
last_reviewed: 2026-12-28
source: api/src/routes/demographics.ts, api/src/routes/approvals.ts, src/app/patients/, src/app/approvals/
design: docs/design/2026-12-28-direct-doctor-demographic-edits-design.md
---

# Demographics (approval workflow)

## Purpose & scope

A doctor actively linked to the patient changes demographics directly. Staff
propose changes, pick the approving doctor, and that doctor approves or denies.
Every applied change becomes a new row in `patient_demographics_versions` and
moves `patient_profiles.current_demographics_version_id`. Every change carries
**Remarks** explaining why.

**In scope:** doctor direct edits, staff draft → submit → approve/deny, approver
choice, stale-base protection, audit events with old and new values.  
**Out of scope:** patient self-service portal, per-field risk-tiered approval,
choosing an approver from another practice.  
**UI:** [docs/usage/demographics/demographics.md](../../usage/demographics/demographics.md)

## Workflows

### State machine

```text
draft → for_approval → approved | denied      (staff)
approved                                       (doctor direct edit)
```

Denied/approved requests are immutable; open a new request to retry.

| Actor | Edit path | Approve/deny |
| --- | --- | --- |
| Doctor with an **active** link to the patient in the practice | Direct: applied immediately | Requests where they are the chosen approver |
| Doctor without an active link (or pending link only) | Draft, like staff | Requests where they are the chosen approver |
| Secretary, nurse, encoder | Draft → submit → chosen doctor decides | No |
| Pharmacist | None | No |

Someone who is both doctor and staff in the practice takes the direct path only
through their own active link. Staff with several roles are allowed when **any**
role is allowed (`hasAnyStaffRole` in `canProposeDemographicChanges`): Pharmacist
plus Secretary may propose; Pharmacist alone may not.

`GET /patients/:patientId` returns `demographicsEditMode` (`direct` | `draft` |
`none`, from `resolveDemographicsEditMode`) and `demographicsApprovers`; the edit
page renders from those.

**Doctor direct edit**

1. Doctor opens patient → **Edit demographics** (active practice).
2. Form prefilled from the current version.
3. **Save changes** (page header) opens a Remarks dialog (required); confirming
   sends `POST /patients/:patientId/demographic-changes` with the
   form's `baseDemographicsVersionId`. One transaction: lock the profile, check
   the base is still current (`409 stale_base_version` otherwise), insert a new
   version, move the pointer, sync `persons`, store an already-`approved` request
   with its items, audit `applied`.

**Staff propose**

1. Staff opens patient → **Edit demographics**.
2. Picks the **Approver** (required).
3. **Save draft** (page header) opens a Remarks dialog (required); confirming
   sends `POST` / `PATCH`, which stores `proposed_values`,
   `base_demographics_version_id`, `assigned_approver_doctor_id`, line items.
4. **Submit** — `POST .../submit?practiceId=` re-checks the approver, then
   `for_approval`.

**Approver choice:** a doctor with an `active` `practice_doctors` row for the
request's practice **and** an `active` `doctor_patient_relationships` row for
the patient in that practice, primary or not (`listEligibleApprovers`). Each
practice has one doctor today, so the list holds that doctor and the page
preselects them. If no doctor qualifies, the page blocks saving and the API
returns `400 no_approver`.

**Approve / deny**

1. Chosen doctor opens **Approvals** for the practice.
2. Inbox lists `for_approval`; **stale** when live `current_demographics_version_id` ≠ request base.
3. **Approve** — transaction: new demographics version, profile pointer, `persons` name/suffix/date of birth/sex synced from the new version, request `approved`, audit.
4. **Deny** — reason required; snapshot unchanged.

Approve blocked on stale base (`409 stale_base_version`). A doctor's direct edit
makes pending staff requests for that patient stale. Staff cannot approve own
submissions.

## Business rules

- Doctors with an active link skip approval; everyone else goes through it.
- Remarks (`change_summary`) are required on draft create, draft update and
  direct edit. Submit doesn't re-check them, so older drafts can still go through.
- Sex (`gender`) can be `male` or `female`. It may stay blank only while the
  current version has none (older patients); once recorded it can't be cleared.
- Allowlisted fields only — see **Permissions**.
- Validations run API-side (`assertAllowedDemographicPatch`, Zod). UI mirrors allowlist.
- Concurrent submit/approve guarded with status checks in transactions.

## Data model

| Entity | Role |
| --- | --- |
| `patient_demographic_change_requests` | Request header, status, chosen approver, remarks, snapshots |
| `patient_demographic_change_items` | Per-field old/new |
| `patient_demographics_versions` | Versioned snapshots including sex (source of truth) |
| `persons` | Kept in sync on every new version: name, suffix, date of birth, sex |
| `audit_logs` | `entity_type` = `demographic_request`; `new_values.changes`, `remarks`, approver |

Column detail: [data dictionary](../../database/data-dictionary.md#patients-and-demographics).
Lifecycle and rows written: [data flows](../../database/data-flows.md#demographic-changes).

## API

Base `/api/v1`. Global conventions: [docs/api/README.md](../../api/README.md).

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/patients/:patientId/demographic-changes` | Doctor direct edit. Body: `practiceId`, `baseDemographicsVersionId`, `proposedValues`, `changeSummary` |
| POST | `/patients/:patientId/demographic-requests` | Create draft. Body: `practiceId`, `changes` or `proposedValues`, `changeSummary`, `approverDoctorId` |
| PATCH | `/demographic-requests/:id` | Update draft (creator only); `approverDoctorId` optional |
| POST | `/demographic-requests/:id/submit?practiceId=` | Submit |
| GET | `/approvals/demographics?practiceId=` | Doctor inbox |
| POST | `/demographic-requests/:id/approve` / `deny` | Doctor decision |

Common errors: `field_not_allowed`, `no_changes`, `stale_base_version`,
`self_approval`, `forbidden`, `validation` (blank remarks, bad sex value),
`invalid_approver`, `no_approver`.

Pure lifecycle rules: `api/src/lib/demographic-policy.ts`.

## Permissions

Server enforcement via `canEditDemographicsDirectly`, `canProposeDemographicChanges`, `canViewPatientInPractice`, `assertEligibleApprover`, assigned approver checks.

Editable JSON keys: `firstName`, `middleName`, `lastName`, `suffix`, `dateOfBirth`, `gender`, `mobileNumber`, `email`, `addressLine1`, `cityMunicipality`, `province`, `countryCode` (`DEMOGRAPHIC_FIELDS` in `api/src/lib/demographics.ts`).

## Integrations

- **Patients** — registration creates version 1 (with sex); overview reads the current snapshot and the caller's edit mode and approvers.
- **Audit** — all state transitions call `writeAudit`; the patient log trail shows old → new values.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Approve returns 409 | Demographics changed after draft base | Reconcile in UI; staff creates new request |
| Doctor's Save changes returns 409 | Someone changed the patient after the form opened | Reload the page and redo the edit |
| Approver list is empty | No doctor in this practice has an active link to the patient | Link a doctor on the patient page |
| Pharmacist cannot edit | No role in propose allowlist | Expected; a doctor can add Secretary, Nurse, or Encoder by clicking the member's row on the Staff page (**Edit roles**) |
| Empty inbox | Not the chosen approver or wrong practice | Check `assigned_approver_doctor_id` |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run test:api` — `demographics.policy.test.ts` | Allowlist, sex rule, change detection, audit values |
| `npm run test:api` — `patient-activity.test.ts` | Log text with values, remarks, approver name |
| `npm run test:api` — `permissions.policy.test.ts` | Propose + approval status policy |
| `npm run smoke` | Staff draft with chosen approver → submit → approve; doctor direct edit of sex and name; log text |
| `npm run smoke:negatives` | Blank remarks, bad approver, bad or cleared sex, staff direct edit 403, staff draft without approver, stale direct edit 409, double approve, tampered `practiceId` |

## Implementation notes

- Routes: `api/src/routes/demographics.ts`, `api/src/routes/approvals.ts`.
- Approve and direct edit share `applyDemographicsVersion` (version insert, pointer, `persons` sync); each stays atomic with its request row and audit (plan §13).
