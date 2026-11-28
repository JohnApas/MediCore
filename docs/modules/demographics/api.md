# Demographics API

**Last updated:** 2026-11-28  
**Base:** `/api/v1` — see [docs/api/README.md](../../api/README.md).

## Create draft

`POST /patients/:patientId/demographic-requests`

```json
{
  "practiceId": "uuid",
  "proposedValues": { "firstName": "...", "mobileNumber": "..." },
  "changeSummary": "optional"
}
```

Response: `{ request, items, before, after }`.

## Update draft

`PATCH /demographic-requests/:requestId` — same body; only creator, status `draft`.

## Submit

`POST /demographic-requests/:requestId/submit?practiceId=uuid`  
Body: `{ "changeSummary": "optional" }`.

## Get request (review)

`GET /demographic-requests/:requestId?practiceId=uuid`  
Includes `items`, `before`, `after`, `isStale`, `currentDemographicsVersionId`.

## List patient history

`GET /patients/:patientId/demographic-requests?practiceId=uuid`

## Doctor inbox

`GET /approvals/demographics?practiceId=uuid`

## Approve / deny

- `POST /demographic-requests/:requestId/approve?practiceId=uuid` — body may include optional `reason`.
- `POST /demographic-requests/:requestId/deny?practiceId=uuid` — body `{ "reason": "required" }`.

## Error codes (common)

| Code | Meaning |
| --- | --- |
| `field_not_allowed` | Unknown demographic field in payload |
| `no_changes` | Proposed snapshot matches base |
| `stale_base_version` | Approve blocked — demographics changed since draft base |
| `self_approval` | Staff attempted to approve own request |
| `forbidden` | Not assigned approver or no practice/patient access |