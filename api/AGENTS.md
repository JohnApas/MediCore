# AGENTS.md — MEDICORE API (`api/`)

Backend: Hono, Drizzle, PostgreSQL, session cookie `medicore_session`.

## Commands

```bash
npm run dev:api          # from repo root
npm run typecheck        # includes API workspace
npm run db:push
npm run db:seed-icd10
```

Env: `api/.env`. Postgres: root `docker compose up -d`.

## Before changing behavior

1. [`docs/api/README.md`](../docs/api/README.md) and `docs/modules/<module>/`.
2. Enforce authorization in every practice-scoped route.
3. Use transactions + `writeAudit` for approvals and catalogue changes.

## After changes

Update API docs; run `npm run typecheck` and `npm run smoke` for Phases 1–4 flows.

Policy: plan §13.