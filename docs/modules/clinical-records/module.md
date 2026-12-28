---
module: clinical-records
status: Implemented
last_reviewed: 2026-11-28
source: api/src/routes/clinical-records.ts, api/src/lib/clinical-record-policy.ts, src/app/clinical-records/
---

# Clinical records

## Purpose & scope

Doctor-authored encounters: narrative fields, ICD-10 diagnoses with snapshots, `draft` → `signed` lifecycle, amendments with immutable version history.

**UI:** patient → **Clinical records**; routes under `src/app/clinical-records/`.

## Workflows

### List

`GET /patients/:patientId/clinical-records?practiceId=` — table by encounter date, type, status. The list page filters status, record type, and text locally.

### Create draft

1. **New encounter** — encounter date, record type, narrative sections, diagnoses.
2. `POST /patients/:patientId/clinical-records` → `status: draft`.

### Edit draft

`PATCH /clinical-records/:id` — **draft only**; **authoring doctor only** (`clinical-record-policy.ts`).

### Sign

1. **Sign record** → `signed`, version `1` (`initial`) in `clinical_record_versions`.
2. Draft fields no longer patchable.

### Amend

1. On `signed` or `amended` record → **Amend** with mandatory `amendmentReason`.
2. New `clinical_record_versions` row (`amendment`); prior snapshot preserved.

## Business rules

- Signed content cannot be silently overwritten — use amendment or remain signed.
- Diagnosis code/description stored as snapshots at sign/amend even if catalogue changes later.
- **Amend policy (MVP):** any doctor with doctor-only patient access may amend, not only the original author — tighten if product requires author-only.

## Data model

`clinical_records`, `clinical_record_versions`, `clinical_diagnoses`. Columns:
[data dictionary](../../database/data-dictionary.md#clinical-records); rows written per step:
[data flows](../../database/data-flows.md#clinical-records).

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/patients/:patientId/clinical-records` | List |
| GET | `/clinical-records/:recordId?practiceId=` | Detail + versions |
| POST | `/patients/:patientId/clinical-records` | Create draft |
| PATCH | `/clinical-records/:recordId` | Draft only |
| POST | `/clinical-records/:recordId/sign` | Sign |
| POST | `/clinical-records/:recordId/amendments` | Amend |

## Permissions

| Actor | List/read | Draft | Sign | Amend |
| --- | --- | --- | --- | --- |
| Doctor (active relationship) | Yes | Own drafts | Own drafts | Yes* |
| Staff | No | No | No | No |

\*See amend policy above.

## Integrations

- **ICD-10** — codes and retire behaviour.
- **Audit** — create, update, sign, amend, list views.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| 400 on PATCH after sign | Must use amendment |
| 403 on PATCH draft | Not authoring doctor |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run test:api` — `clinical-record-policy.ts` | Draft/sign/amend rules |
| `npm run smoke` | Create + sign |
| `npm run smoke:security` / `smoke:negatives` | Staff denied; signed patch blocked |

## Implementation notes

- Policy: `api/src/lib/clinical-record-policy.ts`
- Routes: `api/src/routes/clinical-records.ts`