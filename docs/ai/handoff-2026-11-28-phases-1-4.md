# Agent handoff — Phases 1–4 baseline (2026-11-28)

Paste or `@docs/ai/handoff-2026-11-28-phases-1-4.md` in a new chat to continue.

## Repo state

- **Branch at last push:** `project-setup` → `origin/project-setup` (commit `c8b0bac` — Phase 1–2 only).
- **Likely uncommitted locally:** Phase 3–4 (demographics, ICD-10), expanded module docs, index/README tweaks.
- **Workflow:** merge to `staging` first; meaningful commit bodies per `docs/ai/development-workflow.md`.

## Stack

- **FE:** Vite, React 19, TS, Tailwind 4, shadcn-style UI, React Router, TanStack Query, Zustand (`practice-store`).
- **BE:** `api/` workspace — Hono, Drizzle, PostgreSQL, session cookie `medicore_session`.
- **ADR:** `docs/decisions/2026-11-28-backend-stack.md`
- **DB:** `docker compose up -d` (Postgres **localhost:5433**), `npm run db:push`, `npm run db:seed-icd10`

## Run

```bash
npm run db:push
npm run db:seed-icd10   # optional sample ICD-10
npm run dev:api         # :3000
npm run dev             # :5173, proxies /api
```

Smoke: `docs/usage/00-access.md`

## Implemented (by phase)

| Phase | Scope |
| --- | --- |
| **0 (partial)** | App shell, auth routes, API client, proxy, docker |
| **1** | Auth, practices, staff invites, audit, sessions |
| **2** | Patients, demographics v1 on register, doctor–patient links, duplicates |
| **3** | Demographic change requests: draft → for_approval → approve/deny, stale base check |
| **4** | ICD-10 search, custom codes (doctor), change logs, official read-only |

## Key paths

| Area | Path |
| --- | --- |
| Schema | `api/src/db/schema.ts` |
| Routes | `api/src/routes/{auth,practices,staff,patients,relationships,demographics,approvals,icd10}.ts` |
| Perms | `api/src/lib/permissions.ts`, `api/src/lib/demographics.ts` |
| FE routes | `src/app/router.tsx` |
| Modules | `src/app/{auth,practices,patients,approvals,icd10,shell}/` |

## API map (extra beyond plan §7 naming)

All under `/api/v1`. See `docs/api/README.md`.

- Demographics: `POST/PATCH .../demographic-requests`, `GET .../approvals/demographics`, approve/deny
- ICD-10: `GET/POST/PATCH /icd10`, `GET /icd10/:id/history`

## Docs status

| Layer | Status |
| --- | --- |
| `docs/api`, `docs/database`, `docs/usage`, `docs/README` | Updated through Phase 4 |
| **demographics**, **icd10** | README + workflows + api + permissions + changelog |
| **authentication** | README + workflows + api + changelog (no permissions.md) |
| **staff** | README + workflows only |
| **practices**, **patients** | README stubs only |
| **tests** | Not documented / no Playwright for these flows |

## Agent workflow (user expectation)

1. Read `AGENTS.md` → `docs/README.md` → relevant `docs/modules/<module>/` before behavior changes.
2. Open work: follow `docs/development-roadmap.md` (archived plan for reference only).
3. Update module docs **in the same change** as code (`docs/ai/documentation-rules.md`).

## Smoke

- API: `npm run smoke` (see `scripts/smoke-phases-1-4.mjs`, `docs/dev/testing.md`)
- Browser: `docs/usage/00-access.md`

## Not done / stubs

- Email verification & invitation email (dev token toast for invites).
- Full Phase 0 UI (modal/confirm primitives; basic toast + doctor-only Approvals nav added).
- Phase 5+ (medical history, clinical records).
- Authorization/audit automated test suite.
- Bulk official ICD-10 import.
- Module docs parity for practices/patients/staff (`module.md` migration).
- Practice settings, link doctor, end relationship UI (implemented 2026-11-28).

## Suggested next steps

1. Commit + push Phase 3–4 + docs (if not done).
2. Flesh out `docs/modules/{practices,patients,staff}/` like authentication.
3. Phase 5 per plan, or Playwright for auth → practice → patient → demographics approve.