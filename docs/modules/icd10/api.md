# ICD-10 API

**Last updated:** 2026-11-28  
**Base:** `/api/v1`

## Search

`GET /icd10?q=&status=active&limit=50&practiceId=` (practiceId optional; validates membership when present)

## Get code

`GET /icd10/:codeId`

## Create (doctor)

`POST /icd10`

```json
{
  "code": "Z99.9",
  "description": "Local supplementary code",
  "categoryCode": "optional",
  "source": "local",
  "sourceVersion": "optional",
  "reason": "optional"
}
```

## Update (doctor)

`PATCH /icd10/:codeId`

```json
{
  "description": "optional",
  "categoryCode": "optional",
  "status": "active | inactive | retired",
  "reason": "recommended"
}
```

## History

`GET /icd10/:codeId/history` → `{ history: Icd10ChangeLog[] }`