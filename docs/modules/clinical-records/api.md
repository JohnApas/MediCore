# Clinical records API

**Base:** `/api/v1`

## List

`GET /patients/:patientId/clinical-records?practiceId=&status=`

## Detail

`GET /clinical-records/:recordId?practiceId=` → `{ record, diagnoses, versions }`

## Create draft

`POST /patients/:patientId/clinical-records`

Body includes `encounterDate` (ISO), `recordType`, narrative fields, optional `diagnoses[]` with snapshots or `icd10CodeId`.

## Update draft

`PATCH /clinical-records/:recordId` — only `draft` by authoring doctor.

## Sign

`POST /clinical-records/:recordId/sign` with `{ practiceId }`.

## Amend

`POST /clinical-records/:recordId/amendments` with `amendmentReason` and fields to correct.