---
module: patients
status: Implemented
last_reviewed: 2026-11-28
source: api/src/routes/patients.ts, api/src/routes/relationships.ts, src/app/patients/
---

# Patients

## Purpose & scope

Patient identities, practice-scoped directory, registration with **initial approved** demographics snapshot, doctor–patient relationships, duplicate candidate hints (no auto-merge).

**UI:** [docs/usage/patients/patients.md](../../usage/patients/patients.md)

## Workflows

### Directory

`GET /practices/:practiceId/patients` — doctors see linked patients; staff see patients with any active relationship in the practice.

Query: `q` (name, patient number, or mobile), `status`, `recent=1` (created in the last 30 days), `limit` (default 25, max 100), `offset`. Response includes `total`.

### Register

1. Register patient in active practice.
2. Transaction: `person`, `patient_profiles`, demographics v1 (pre-approved), default doctor–patient relationship.

Optional `linkDoctorId` when multiple doctors in practice.

### Overview

`GET /patients/:patientId?practiceId=` — demographics snapshot + relationships. Without access → **403** (not empty shell).

### Duplicate review

`GET /practices/:practiceId/patients/duplicate-candidates` — manual review only.

### Link / end relationship

`POST /doctor-patient-relationships`, `POST /doctor-patient-relationships/:id/end`.

### Demographic edits after registration

Approval workflow — [demographics module](../demographics/module.md).

## Business rules

- `user_id` may be null (no patient portal login).
- Server enforces membership + relationship; never trust client `practiceId` alone.

## Data model

`persons`, `patient_profiles`, `patient_demographics_versions`, `doctor_patient_relationships`.

## API

| Method | Path |
| --- | --- |
| GET/POST | `/practices/:practiceId/patients` |
| GET | `/practices/:practiceId/patients/duplicate-candidates` |
| GET | `/patients/:patientId?practiceId=` |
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
| `npm run smoke` | Register + overview |
| `npm run smoke:security` | Cross-practice denial |

## Implementation notes

- `api/src/routes/patients.ts`, `relationships.ts`