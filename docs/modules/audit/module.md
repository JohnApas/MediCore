---
module: audit
status: Implemented
last_reviewed: 2026-12-29
source: api/src/lib/audit.ts, api/src/routes/audit.ts
---

# Audit

## Purpose & scope

Append-only `audit_logs` on sensitive actions plus permission-scoped **read** API (plan §7).

**In scope:** `writeAudit` helper; `GET /audit-logs` search; practice audit page at `/app/audit`.  
**Out of scope:** export jobs, tamper-evident archival.

## Workflows

### Write path (automatic)

Route handlers call `writeAudit` inside transactions for creates, approvals, clinical sign/amend, catalogue changes, etc. Application users cannot update or delete audit rows.

### Read path

1. Authenticated user passes `practiceId` (required).
2. API resolves scope: doctors → full practice log; staff → `actorUserId = self` only.
3. Optional filters: `patientId`, `entityType`, cursor `before`, `limit`.
4. Search itself writes `audit_log.searched`.
5. UI: **Audit** in the app shell. Doctors see the practice log; staff see their own actions. Filters apply on change; a partial patient id sends no request. The **Activity** list loads 25 entries at a time with infinite scroll using `nextBefore`. Patient profiles show a **Log trail** card (registration, demographic changes, doctor links) via `GET /patients/:patientId/activity` — see [patients module](../patients/module.md#log-trail). Same rule: staff see only their own rows.
6. Practice setup and team rows are also shown as plain-English sentences (actor name, practice, time) in the **Log trail** card on the **Practices** tab (`/app/practices`) via `GET /practice-activity` — see [practices module](../practices/module.md#log-trail). Same rule: staff see only their own rows.
7. Profile Save, photo upload, and photo remove write `user` / `updated`. Account shows those rows in a **Log trail** via `GET /profile-activity`. The list is the signed-in user's own rows only. Sentences name the actor, the changed field or picture, and the time. Old and new values are omitted. Registration `created` rows stay out.

## Business rules

- List response omits bulk `oldValues`/`newValues` JSON (summary fields only).
- Staff never see other users' audit rows in MVP.

## Data model

`audit_logs` — columns and the `entity_type` → `entity_id` map in the
[data dictionary](../../database/data-dictionary.md#audit_logs).

## API

`GET /api/v1/audit-logs` — see query parameters in prior `api.md` content (same contract).

## Permissions

| Role | Scope |
| --- | --- |
| Doctor | `doctor_practice` |
| Secretary / nurse / encoder | `staff_own` |
| Others | `403` |

`resolveAuditSearchScope` in `api/src/routes/audit.ts`.

## Integrations

All modules that mutate clinical/administrative data should call `writeAudit`.

## Troubleshooting

Empty staff search: expected — only own actions visible.

## Testing

| Suite | Covers |
| --- | --- |
| `npm run test:api` | Audit scope unit test in `permissions.policy.test.ts` |
| `npm run smoke:security` | Doctor audit query |

## Implementation notes

- Never expose write/delete audit endpoints.
- UI hiding is not a security control — scope enforced in route.