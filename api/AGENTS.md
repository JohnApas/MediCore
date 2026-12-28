# AGENTS.md — MEDICORE API (`api/`)

Backend: Hono, Drizzle, PostgreSQL, session cookie `medicore_session`.

## Commands

```bash
npm run dev:api          # from repo root
npm run typecheck        # includes API workspace
npm run db:migrate
npm run db:generate -- --name <change>   # after editing src/db/schema.ts
npm run db:seed-icd10
```

Schema changes ship as committed migrations in `api/drizzle/`; do not rely on
`db:push` outside throwaway local databases. Workflow:
[`docs/database/README.md`](../docs/database/README.md#migrations).

Env: `api/.env`. Postgres: root `docker compose up -d`.

## Before changing behavior

1. [`docs/api/README.md`](../docs/api/README.md) and `docs/modules/<module>/`.
2. Enforce authorization in every practice-scoped route.
3. Use transactions + `writeAudit` for approvals and catalogue changes.

## After changes

Update API docs; run `npm run typecheck`, `npm run test:api`, `npm run smoke`, and
`npm run smoke:security` before pilot-related changes.

Policy: plan §13.