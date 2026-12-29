---
module: patients
status: Implemented
last_reviewed: 2026-12-28
source: api/src/routes/patients.ts, api/src/routes/relationships.ts, src/app/patients/
---

# Patients

## Purpose & scope

Patient identities, practice-scoped directory, registration with **initial approved** demographics snapshot, doctor–patient relationships, duplicate candidate hints (no auto-merge).

**UI:** [docs/usage/patients/patients.md](../../usage/patients/patients.md)

## Workflows

### Directory

`GET /practices/:practiceId/patients` — doctors see linked patients; staff see patients with any active relationship in the practice. Each row carries the current demographics name (`firstName`, `middleName`, `lastName`), `gender`, `dateOfBirth`, `mobileNumber`, and address (`addressLine1`, `cityMunicipality`, `province`) plus `patientNumber` and `patientStatus`.

Query: `q` (name, patient number, or mobile), `status`, `recent=1` (created in the last 30 days), `limit` (default 25, max 100), `offset`. Response includes `total`.

### Register

1. Register patient in active practice.
2. Transaction: `person`, `patient_profiles`, demographics v1 (pre-approved), default doctor–patient relationship.

Required body fields: `firstName`, `middleName`, `lastName`, `gender` (`male` | `female`, labelled **Sex** in the UI, stored on demographics version 1 and `persons.gender`), `addressLine1`, `dateOfBirth` (`YYYY-MM-DD`), `email`, `mobileNumber` (labelled **Contact number**). Missing or invalid → **400**.

Optional: `suffix`, `cityMunicipality`, `province`, `relationshipType`, `linkDoctorId` (when multiple doctors in practice).

### Overview

`GET /patients/:patientId?practiceId=` — demographics snapshot + relationships. Without access → **403** (not empty shell).

`patient.gender` and `demographics.gender` come from the current demographics
version. The response also carries, for the caller:

- `demographicsEditMode`: `direct` (doctor with their own active link; changes
  apply immediately), `draft` (staff, or a doctor without an active link; goes
  through approval), or `none` (pharmacist only, or staff of an inactive
  practice).
- `demographicsApprovers`: `[{ doctorId, displayName, isPrimary }]`, the doctors
  a `draft` request can go to. Empty unless the mode is `draft`.

### Log trail

`GET /patients/:patientId/activity?practiceId=&cursor=&limit=` (default 20, max 50) — newest first, from `audit_logs` rows for this patient and practice with `entityType` `patient`, `demographic_request`, or `doctor_patient_relationship`. Each entry has `actorName` ("Dr. Ana Reyes", staff name, or "System"), `occurredAt`, and a plain-English `summary` (`describePatientActivity` in `api/src/lib/patient-activity.ts`), e.g. "registered the patient as P-000123", "approved the change to contact number and address", "linked Dr. Ana Reyes as consulting doctor". Pass `nextCursor` back as `cursor` for older entries.

Visibility matches the audit log: doctors see every entry; staff see only their own. No patient access → **403**.

Demographic audit rows store `newValues.changes` (`[{ field, from, to }]`) and the requester's `remarks`, so summaries read like `changed sex from Female to Male and last name from Santos to Reyes: "Typo at registration"` or `sent the change to Dr. Ana Cruz for approval`. Approve and deny lines quote the doctor's reason, not the requester's remarks. Older rows without `changes` fall back to field names (`newValues.fields`), then to "N fields".

There is no delete-patient feature yet, so nothing is logged for deletes.

### Duplicate review

`GET /practices/:practiceId/patients/duplicate-candidates` — manual review only.

### Link / end relationship

`POST /doctor-patient-relationships`, `POST /doctor-patient-relationships/:id/end`.

### Demographic edits after registration

Approval workflow — [demographics module](../demographics/module.md).

## Business rules

- `user_id` may be null (no patient portal login). Self-registered patient accounts (`users.account_type = 'patient'`) are not linked here yet.
- Server enforces membership + relationship; never trust client `practiceId` alone.

## Data model

`persons`, `patient_profiles`, `patient_demographics_versions`, `doctor_patient_relationships`.
Columns: [data dictionary](../../database/data-dictionary.md#patients-and-demographics); rows
written at registration: [data flows](../../database/data-flows.md#patients).

## API

| Method | Path |
| --- | --- |
| GET/POST | `/practices/:practiceId/patients` |
| GET | `/practices/:practiceId/patients/duplicate-candidates` |
| GET | `/patients/:patientId?practiceId=` |
| GET | `/patients/:patientId/activity?practiceId=` |
| POST | `/doctor-patient-relationships` |
| POST | `/doctor-patient-relationships/:id/end` |

## Permissions

See plan role matrix; `canViewPatientInPractice` for reads. Register: doctor or authorized staff.

## Integrations

Demographics, medical history, clinical records (doctor-only downstream).

## Troubleshooting

403 on patient detail: wrong `practiceId` or no relationship — see `smoke:negatives`.

## Testing

| Suite | Covers |
| --- | --- |
| `npm run test:api` | `describePatientActivity` sentences (`patient-activity.test.ts`) |
| `npm run smoke` | Register + overview + patient log trail |
| `npm run smoke:security` | Cross-practice denial |
| `npm run test:e2e:patients` | Playwright E2E regression: directory, registration, detail, demographics edit, link doctor |

### Playwright E2E test files

- `playwright-tests/patients/patient-directory.spec.ts` — List view, search, filters
- `playwright-tests/patients/patient-registration.spec.ts` — Form validation, duplicates
- `playwright-tests/patients/patient-detail.spec.ts` — Profile, relationships, log trail
- `playwright-tests/patients/demographics-edit.spec.ts` — Doctor direct edit, staff draft mode
- `playwright-tests/patients/link-doctor.spec.ts` — Doctor–patient relationship management

## Implementation notes

- `api/src/routes/patients.ts`, `relationships.ts`, `patient-activity.ts`