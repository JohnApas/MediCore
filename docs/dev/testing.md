# Testing and smoke

**Last updated:** 2026-12-28  
**Status:** Active — maps to plan §10, §13.11

## Commands

```bash
npm run typecheck       # FE + API TypeScript
npm run build           # production FE build
npm run test:api        # API policy unit tests (no DB)
npm run smoke           # API Phases 1–6 happy path (needs API :3000 + DB)
npm run smoke:security  # Phase 7 isolation / doctor-only negatives
npm run smoke:negatives # Plan §10 essential negative cases
```

Prerequisites for smoke scripts: `docker compose up -d`, `npm run db:migrate`, `npm run dev:api`.

## Plan §10 coverage map

| Plan requirement | Where covered |
| --- | --- |
| Permission policy functions | `permissions.policy.test.ts` |
| Demographic validation | `demographics.policy.test.ts` |
| Approval state transitions | `demographic-policy.ts` + policy tests |
| ICD-10 status / source rules | `icd10-policy.ts` + `icd10-policy.test.ts` |
| Clinical record lifecycle | `clinical-record-policy.ts` + policy tests |
| Practice membership & staff access | `smoke`, `smoke:negatives` (revoked staff) |
| Doctor–patient relationship | `smoke`, `smoke:security` |
| Demographic approval transaction | `smoke` steps 8–13 |
| ICD-10 update + audit | `smoke`, `smoke:negatives` (official patch denied) |
| Clinical sign + amendment guard | `smoke`, `smoke:security`, `smoke:negatives` |
| Audit events | All smoke scripts (implicit) + audit API in `smoke:security` |

### E2E flow (plan §10 items 1–12)

Covered by **`npm run smoke`** plus browser checklist in [`docs/usage/00-access.md`](../usage/00-access.md).
Playwright automation is not wired yet.

### Essential negative tests (plan §10)

| Negative case | Script |
| --- | --- |
| Tampered `practiceId` | `smoke:negatives` |
| Guessed patient UUID | `smoke:security` |
| Staff → doctor-only endpoints | `smoke`, `smoke:security` |
| Revoked staff reuses session | `smoke:negatives` |
| Staff self-approve | `smoke:security` |
| Second approval on decided request | `smoke:negatives` |
| Retire ICD-10 referenced by record | `smoke:negatives` |
| Edit signed record without amendment | `smoke:negatives`, `smoke:security` |
| Cross-practice access | `smoke:security` |

## API unit tests

`npm run test:api` runs `api/src/lib/*.test.ts` via Node test runner + tsx.

## Integration / smoke scripts

| Script | File |
| --- | --- |
| Happy path | [`scripts/smoke-phases-1-4.mjs`](../../scripts/smoke-phases-1-4.mjs) |
| Phase 7 security | [`scripts/smoke-phase7-security.mjs`](../../scripts/smoke-phase7-security.mjs) |
| Plan §10 negatives | [`scripts/smoke-plan10-negatives.mjs`](../../scripts/smoke-plan10-negatives.mjs) |

## Module testing pointers

Each migrated `docs/modules/<module>/module.md` § **Testing** lists suites for that module.
Legacy split files are being merged per plan §13.10.

## Browser smoke

Manual checklist: `docs/usage/00-access.md`.

## Definition of done (testing)

- Behavior change includes unit or smoke updates when applicable.
- `module.md` § Testing updated when paths change.
- Report commands run in PR description.

See [`pilot-readiness.md`](pilot-readiness.md).