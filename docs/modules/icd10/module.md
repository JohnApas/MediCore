---
module: icd10
status: Implemented
last_reviewed: 2026-12-29
source: api/src/routes/icd10.ts, api/src/lib/icd10-policy.ts, src/app/icd10/
---

# ICD-10 catalogue

## Purpose & scope

Search diagnosis codes; doctors create and maintain **local custom** codes, deactivate/retire entries, and view change history. Official seed rows are read-only for description edits.

**UI:** [docs/usage/icd10/icd10.md](../../usage/icd10/icd10.md)

## Workflows

### Search

**UI:** `Icd10SearchPage` (`/app/icd10`)  
**API:** `GET /api/v1/icd10?q=&status=active&limit=50`

Any authenticated user may search; optional `practiceId` validates membership.
Results update as the user types, after a 250 ms pause.

### Seed (local dev)

```bash
npm run db:seed-icd10
```

Sample codes (`I10`, `E11.9`, …); idempotent per code.

### Add custom code (doctor)

1. **Add custom code** opens `Icd10NewModal` on `/app/icd10` → code, description, optional category/reason.
2. `POST /icd10` → `source: local`, `is_custom: true`, change log + audit.
3. The catalogue refreshes and the new code opens in the detail modal. `/app/icd10/new` redirects to `/app/icd10`.

### Maintain (doctor)

- **Custom** — edit description; set `active` | `inactive` | `retired`.
- **Official** — description patch blocked (`official_readonly`); status rules in `icd10-policy.ts`.

### Change history

`GET /icd10/:codeId/history` — UI timeline on detail page.

### Clinical records link

Encounters snapshot code/description at sign/amend via `clinical_diagnoses` — see [clinical-records module](../clinical-records/module.md).

## Business rules

- Retire sets `deleted_at`; codes referenced by signed records are not physically deleted.
- Status transition labels: `api/src/lib/icd10-policy.ts`.

## Data model

`icd10_codes`, `icd10_change_logs`. Dictionary: [data dictionary](../../database/data-dictionary.md#icd-10).

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/icd10` | Search |
| GET | `/icd10/:codeId` | Detail |
| POST | `/icd10` | Doctor create custom |
| PATCH | `/icd10/:codeId` | Doctor maintain |
| GET | `/icd10/:codeId/history` | Change log |

## Permissions

| Action | Doctor | Staff |
| --- | --- | --- |
| Search / view / history | Yes | Yes |
| Create / patch / retire | Yes | No |
| Edit official description | No | No |

`assertDoctorProfileForUser` on writes. Shared catalogue (no practice-scoped split in MVP).

## Integrations

- **Clinical records** — diagnosis picker and snapshots.

## Troubleshooting

| Code | Meaning |
| --- | --- |
| `official_readonly` | Tried to edit official description |
| `doctor_required` | Non-doctor maintenance |

## Testing

| Suite | Covers |
| --- | --- |
| `npm run test:api` — `icd10-policy.test.ts` | Official vs custom patch rules |
| `npm run smoke` | Search + custom create |
| `npm run smoke:negatives` | Official patch denied; retire while referenced |

## Implementation notes

- Route: `api/src/routes/icd10.ts`; policy extracted for unit tests (Phase 7).