---
module: medical-history
status: Implemented
last_reviewed: 2026-11-28
source: api/src/routes/medical-history.ts, src/app/patients/PatientMedicalHistoryPage.tsx
---

# Medical history

## Purpose & scope

Longitudinal structured history per patient and practice: allergies, medications, conditions, surgical/family/social history. **Doctor-only** in this release.

**Out of scope:** staff or patient portal access.

## Workflows

### View (doctor)

1. Patient profile → **Medical history** (doctor-only nav).
2. `GET /patients/:patientId/medical-history?practiceId=` — audits `viewed`.

### Add

1. Section → **Add** → structured `content` JSON + `historyType`.
2. `POST` → audit `created` + change log row.

### Update / archive

`PATCH /medical-history/:id` — update `content` or set `status` to `archived` / `entered_in_error` with optional reason.

The history page can expand an item timeline from `GET /medical-history/:id/history`.

### Item timeline

`GET /medical-history/:id/history?practiceId=`

## Business rules

- Requires active doctor–patient relationship (`assertDoctorOnlyPatientAccess`).
- Guessing a patient UUID without relationship → **403**.

## Data model

`patient_medical_histories`, `patient_medical_history_change_logs`. Columns and the
`content` JSON shape: [data dictionary](../../database/data-dictionary.md#medical-history).

## API

| Method | Path |
| --- | --- |
| GET | `/patients/:patientId/medical-history?practiceId=` |
| POST | `/patients/:patientId/medical-history` |
| PATCH | `/medical-history/:id` |
| GET | `/medical-history/:id/history?practiceId=` |

`historyType`: `allergy | medication | medical | surgical | family | social | other`.

## Permissions

| Actor | Read | Create | Update | Archive |
| --- | --- | --- | --- | --- |
| Doctor (active relationship) | Yes | Yes | Yes | Yes |
| All staff roles | No | No | No | No |
| Patient user | No | No | No | No |

## Integrations

- **Patients** — entry from patient profile.
- **Audit** — view and mutations logged.

## Troubleshooting

Staff seeing 403 on history routes is **expected** (enforcement is API-side, not UI-only).

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Create + list |
| `npm run smoke:security` | Staff denied; guessed UUID |

## Implementation notes

- `api/src/routes/medical-history.ts`
- `api/src/lib/permissions.ts` — `assertDoctorOnlyPatientAccess`