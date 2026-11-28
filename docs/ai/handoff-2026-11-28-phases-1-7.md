# Agent handoff — through Phase 7 baseline (2026-11-28)

Paste or `@docs/ai/handoff-2026-11-28-phases-1-7.md` to continue pilot/security work.

**Execution plan:** [`docs/development-roadmap.md`](../development-roadmap.md) (replaces archived phase doc).

## Repo state

- Phases **1–6** feature-complete (API + FE baseline).
- Phase **7** engineering gates: `npm run test:api`, `npm run smoke:security`.
- Prior handoff for 1–4 only: [`handoff-2026-11-28-phases-1-4.md`](handoff-2026-11-28-phases-1-4.md).

## Run

```bash
docker compose up -d
npm run db:push
npm run dev:api
npm run dev
npm run typecheck
npm run test:api
npm run smoke
npm run smoke:security
```

## Phase 7 artifacts

| Path | Purpose |
| --- | --- |
| `api/src/lib/*-policy.ts` | Testable demographic + clinical lifecycle rules |
| `api/src/lib/permissions.policy.test.ts` | Role matrix unit tests |
| `scripts/smoke-phase7-security.mjs` | Isolation and negative API tests |
| `docs/dev/pilot-readiness.md` | Pilot checklist |
| `docs/architecture/security-baseline.md` | Security controls vs gaps |
| `docs/decisions/2026-11-28-business-rules-baseline.md` | Plan §8 decisions |

## Still open before real PHI

Legal/privacy review, MFA, rate limits, audit read API, backup drills, email delivery,
performance and a11y audits — see `docs/dev/pilot-readiness.md`.