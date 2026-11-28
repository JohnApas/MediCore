# Demographics permissions

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 3 baseline)

All routes require an authenticated session. Practice membership and patient access are enforced server-side.

| Action | Doctor | Secretary | Nurse | Encoder | Pharmacist |
| --- | --- | --- | --- | --- | --- |
| View patient demographics (approved snapshot) | Yes* | Yes* | Yes* | Yes* | Yes* |
| Create/edit demographic **draft** | Yes | Yes | Yes | Yes | No |
| Submit for approval | Yes | Yes | Yes | Yes | No |
| View own practice request history | Yes | Yes | Yes | Yes | Yes* |
| Approval inbox & approve/deny | Assigned doctor only | No | No | No | No |

\* Requires active practice access and an authorized doctor–patient relationship (see `canViewPatientInPractice`).

## Editable fields (allowlist)

Only these JSON keys are accepted in create/patch payloads:

`firstName`, `middleName`, `lastName`, `suffix`, `dateOfBirth`, `mobileNumber`, `email`, `addressLine1`, `cityMunicipality`, `province`, `countryCode`.

**Source:** `api/src/lib/demographics.ts` (`DEMOGRAPHIC_FIELDS`).

## Audit

Create, update, submit, approve, and deny actions write `audit_logs` with `entity_type` `demographic_request`.