# Demographics approval workflows

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 3 baseline)

## State machine

```text
draft → for_approval → approved | denied
```

Denied and approved requests are immutable; start a new request to try again.

## Who can propose changes

| Actor | Can create/edit draft | Can submit |
| --- | --- | --- |
| Doctor (in practice) | Yes | Yes |
| Secretary, nurse, encoder | Yes | Yes |
| Pharmacist | No | No |

**API:** `canProposeDemographicChanges` in `api/src/lib/permissions.ts`.

## Propose changes

**UI:** `PatientDemographicsEditPage` (`/app/patients/:patientId/demographics/edit`)  
**API:** `POST /api/v1/patients/:patientId/demographic-requests` (create draft), `PATCH /api/v1/demographic-requests/:id` (update draft)

1. User opens patient → **Edit demographics** (active practice required).
2. Form is prefilled from the **current approved** demographics snapshot.
3. User edits allowlisted fields and **Save draft** — API stores `proposed_values`, `base_demographics_version_id`, and per-field rows in `patient_demographic_change_items`.
4. User reviews the before/after table, then **Submit for approval** → `POST .../submit?practiceId=`.

**Assigned approver:** primary doctor–patient relationship in the practice, else first active relationship (`resolveApproverDoctorId`).

## Approve or deny

**UI:** `DemographicApprovalsInboxPage`, `DemographicApprovalReviewPage`  
**API:** `GET /api/v1/approvals/demographics`, `POST .../approve`, `POST .../deny`

1. Assigned doctor opens **Approvals** for the active practice.
2. Inbox lists `for_approval` requests; **stale** rows mean `current_demographics_version_id` ≠ request `base_demographics_version_id`.
3. Review field-level diffs; **Approve** runs a transaction: new `patient_demographics_versions` row, update `patient_profiles.current_demographics_version_id`, mark request approved, audit.
4. **Deny** requires a reason; approved snapshot is unchanged.

Doctors cannot approve when the base version is stale (`409 stale_base_version`). Staff cannot approve their own submissions (doctors may approve their own in a single-doctor practice).

## History

**UI:** Patient detail — demographic change history list  
**API:** `GET /api/v1/patients/:patientId/demographic-requests?practiceId=`