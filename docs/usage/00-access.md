# Local access (Phase 1–2)

**Last updated:** 2026-11-28  
**Status:** Active

## Prerequisites

- Node.js 20+
- Docker (for PostgreSQL on port **5433**)

## First-time setup

```bash
npm install
cp .env.example api/.env   # adjust if needed
docker compose up -d
npm run db:push
```

## Run

Use two terminals:

```bash
npm run dev:api   # http://localhost:3000
npm run dev       # http://localhost:5173 — proxies /api to the API
```

## Smoke flow

Full **login / register** steps, account types, and error cases:
[`docs/modules/authentication/workflows.md`](../modules/authentication/workflows.md).

Short checklist:

1. Open http://localhost:5173/register — create a **doctor** account (license required).
2. Sign in → **Practices** → create a practice.
3. **Staff** → invite a secretary email; copy the dev `acceptToken` alert.
4. Register a **staff** account with that email → `/app/invite/accept` → paste token.
5. Switch practice in the header → **Patients** → register a patient; review duplicate warnings.

## Notes

- Email verification and outbound invitation email are **stubbed** (accounts mark verified on register; invite token shown in dev alert).
- PostgreSQL defaults to `localhost:5433` so a local Postgres on 5432 does not conflict.