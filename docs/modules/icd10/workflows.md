# ICD-10 workflows

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 4 baseline)

## Search catalogue

**UI:** `Icd10SearchPage` (`/app/icd10`)  
**API:** `GET /api/v1/icd10?q=&status=active&limit=50`

Any authenticated user with optional practice context may search. Default status filter is `active`.

## Sample data (local dev)

```bash
npm run db:seed-icd10
```

Inserts a small WHO-labelled sample set (`I10`, `E11.9`, `J06.9`, `R50.9`). Idempotent per code.

## Add local custom code (doctor)

**UI:** `Icd10NewPage`  
**API:** `POST /api/v1/icd10`

1. Doctor opens **Add custom code**.
2. Enters code, description, optional category and reason.
3. API stores `source: local`, `is_custom: true`, writes `icd10_change_logs` and audit.

## Maintain code (doctor)

**UI:** `Icd10DetailPage`  
**API:** `PATCH /api/v1/icd10/:codeId`

- **Custom (`isCustom`)** — description may be edited; status may be `active`, `inactive`, or `retired`.
- **Official (`isCustom: false`)** — description cannot be changed via API (`official_readonly`); deactivate/retire via status if exposed in UI.

Each change appends `icd10_change_logs` with before/after snapshots.

## Change history

**API:** `GET /api/v1/icd10/:codeId/history`  
**UI:** timeline on code detail page.

## Foundation for clinical records

`clinical_diagnoses` table exists for Phase 5+; no clinical-record UI yet. Future diagnoses should store code/description snapshots at use time per plan.