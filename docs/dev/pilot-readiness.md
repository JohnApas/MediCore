# Pilot readiness (Phase 7)

**Last updated:** 2026-12-28  
**Status:** In progress — engineering gates below must pass before clinic onboarding.

Maps to [development roadmap](../development-roadmap.md) Track A and [security baseline](../architecture/security-baseline.md).

## Engineering gates (automated)

Run with Postgres (`docker compose up -d`), `npm run db:migrate`, and API on `:3000`:

```bash
npm run typecheck
npm run test:api
npm run smoke
npm run smoke:security
npm run smoke:negatives
```

Browser checklist: [`docs/usage/00-access.md`](../usage/00-access.md).

## Engineering gates (manual)

| Check | Owner | Status |
| --- | --- | --- |
| Cross-practice isolation | `smoke:security` | Automated |
| Staff denied clinical endpoints | `smoke` + `smoke:security` | Automated |
| Signed record not silently overwritten | `smoke:security` | Automated |
| Role matrix (demographic propose) | `test:api` | Automated |
| Session cookie `HttpOnly` / `Secure` in prod | DevOps | Pending deploy config |
| Secrets not in git | All | `.env` gitignored |
| CORS origin locked to FE host | `api/src/env.ts` | Verify per environment |

## Operational (before real PHI)

| Item | Reference |
| --- | --- |
| Business rules frozen | [`docs/decisions/2026-11-28-business-rules-baseline.md`](../decisions/2026-11-28-business-rules-baseline.md) |
| Security engineering baseline | [`architecture/security-baseline.md`](../architecture/security-baseline.md) |
| Backup + restore drill | Document RPO/RTO in hosting runbook (not in repo) |
| Privacy / legal sign-off | Qualified PH counsel — plan §9 |
| UAT with clinic staff | Script from usage guides + smoke flows |
| Production checklist | Staging → `main` only; env parity |

## Known MVP gaps (risk-accept or fix pre-pilot)

- No invitation/verification email (dev tokens only; resend available on Staff)
- Audit search UI at `/app/audit` (no export)
- No performance benchmarks (patient search / record lists)
- No formal accessibility audit
- Pharmacist role has no dedicated workflows

## Definition of done for Phase 7 code changes

1. Authorization behavior covered by unit or smoke tests  
2. `docs/dev/testing.md` and module docs updated if behavior changes  
3. No new endpoints without Zod + permission checks  