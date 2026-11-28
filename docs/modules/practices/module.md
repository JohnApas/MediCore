---
module: practices
status: Implemented
last_reviewed: 2026-11-28
source: api/src/routes/practices.ts, src/app/practices/, src/stores/practice-store.ts
---

# Practices

## Purpose & scope

Doctor-owned workspaces: create/list practices, settings, practice switcher context, active practice doctors list (link patient UI).

**UI:** [docs/usage/practices/practices.md](../../usage/practices/practices.md)

## Workflows

### Create practice

Doctor registers → `POST /api/v1/practices` → owner doctor membership row on create.

### Switch practice

Client `practice-store` tracks `activePracticeId`; routes require explicit `practiceId` query/body on API calls.

### Settings

`GET/PATCH /api/v1/practices/:practiceId` — doctor access required.

### Doctors in practice

`GET /api/v1/practices/:practiceId/doctors` — active doctors for relationship/link UI.

## Business rules

- A user sees only practices where they have active doctor or staff membership.
- Schema supports multiple doctors per practice; MVP UI treats creating doctor as primary owner.

## Data model

`practices`, `practice_doctors`, related membership tables.

## API

| Method | Path |
| --- | --- |
| GET/POST | `/practices` |
| GET/PATCH | `/practices/:practiceId` |
| GET | `/practices/:practiceId/doctors` |

## Permissions

Create: authenticated doctor. List/detail/patch: `assertPracticeAccess` for that practice.

## Integrations

Staff invites, patient directory, and all practice-scoped modules.

## Troubleshooting

Empty practice list after login: user has no memberships or invitations not accepted.

## Testing

| Suite | Covers |
| --- | --- |
| `npm run smoke` | Create practice step |

## Implementation notes

- `api/src/routes/practices.ts`
- FE: `src/stores/practice-store.ts`