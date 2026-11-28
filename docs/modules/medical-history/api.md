# Medical history API

**Base:** `/api/v1` (session required)

## List

`GET /patients/:patientId/medical-history?practiceId=`

Returns `{ items: PatientMedicalHistory[] }`. Audits sensitive `viewed` access.

## Create

`POST /patients/:patientId/medical-history`

```json
{
  "practiceId": "uuid",
  "historyType": "allergy | medication | medical | surgical | family | social | other",
  "content": { "substance": "...", "notes": "...", "source": "clinician" }
}
```

## Update / archive

`PATCH /medical-history/:id`

```json
{
  "practiceId": "uuid",
  "content": { },
  "status": "active | archived | entered_in_error",
  "reason": "optional"
}
```

## Item change log

`GET /medical-history/:id/history?practiceId=`