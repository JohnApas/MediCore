# Local access (Phase 1–4 baseline)

**Last updated:** 2026-12-28  
**timestamp:** 2026-12-28
**Status:** Active

Index of all browser guides: [README.md](README.md).

## Prerequisites

- Node.js 20+
- Docker (for PostgreSQL on port **5433**)

## First-time setup

```bash
npm install
cp .env.example api/.env   # adjust if needed
docker compose up -d
npm run db:migrate
```

A database first set up with `db:push` needs a one-time baseline before
`db:migrate` works; see [Database migrations](../database/README.md#one-time-databases-built-with-dbpush).

## Run

Use two terminals:

```bash
npm run dev:api   # http://localhost:3000
npm run dev       # http://localhost:5173 — proxies /api to the API
```

## Smoke flow

Full **login / register** steps, account types, and error cases:
[`docs/modules/authentication/module.md`](../modules/authentication/module.md).

Short checklist:

1. Open http://localhost:5173/register — set **Account type** (first field, defaults to **Patient**) to **Doctor**, fill in name, birthday, gender, email, password, and PRC license, then create the account.
2. Sign in → **Practices** → create a practice.
3. **Staff** → invite a secretary by the email they will use to register.
4. Register a **staff** account with that email → **Practices** → **Practice invitations** card on the right → **Accept**.
5. Switch practice in the header → **Patients** → register a patient; review duplicate warnings.
6. **Edit demographics** on a patient → save draft → submit for approval; as doctor, open **Approvals** and approve.
7. Run `npm run db:seed-icd10` then open **ICD-10** to search; doctors can add custom codes.

## Automated API smoke

With API on port 3000 and database up:

```bash
npm run smoke
```

See [`docs/dev/testing.md`](../dev/testing.md).

## Notes

- Email verification and outbound invitation email are **stubbed** (accounts mark verified on register; invite token shown in dev alert).
- PostgreSQL defaults to `localhost:5433` so a local Postgres on 5432 does not conflict.