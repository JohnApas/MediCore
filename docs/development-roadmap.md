# MEDICORE development roadmap

**Last updated:** 2026-12-28  
**Status:** Active — sole execution plan for agents and engineers

MVP feature delivery from the old blueprint is **shipped**; polish and extension
work live here. Deferred blueprint items are summarized in
[`not-yet-done.md`](not-yet-done.md). **Do not** use
[`archive/MEDICORE-implementation-plan.md`](archive/MEDICORE-implementation-plan.md)
for execution planning.

For **current** API and workflows, prefer `docs/modules/<module>/module.md` and
`docs/usage/`.

## Baseline (what is already shipped)

| Area | Status | Notes |
| --- | --- | --- |
| Auth, sessions, practice scope | Done | Email verification stubbed |
| Patient accounts (register + welcome page) | Done | Default account type; no clinic access; not linked to patient records |
| Practices, staff invites, roles | Done | In-app accept/decline by email (no outbound invite email) |
| Patients, relationships, duplicates | Done | Portal link not implemented |
| Demographics draft → approve/deny | Done | See business-rules ADR for edge cases |
| ICD-10 search, custom codes, history | Done | Sample seed only; no bulk official import |
| Medical history (doctor-only) | Done | Structured sub-tables deferred (single JSON model) |
| Clinical records sign / amend | Done | Optional vitals/attachments not built |
| Audit writes + search UI | Done | No export |
| Phase 7 engineering gates | Partial | `test:api`, `smoke`, `smoke:security` exist |

**Run locally:** [`docs/usage/00-access.md`](usage/00-access.md)  
**Pilot checklist:** [`docs/dev/pilot-readiness.md`](dev/pilot-readiness.md)  
**Handoff:** [`docs/ai/handoff-2026-11-28-phases-1-7.md`](ai/handoff-2026-11-28-phases-1-7.md)

## How to plan new work

1. **In this roadmap** — pick an open item below; update module docs in the same PR.
2. **Post-MVP product** — use design-doc skill → `docs/design/` → user approval → code.
3. **Future backlog snapshot** — [`not-yet-done.md`](not-yet-done.md) (not required for polish passes).

MVP scope boundaries are frozen in
[`docs/decisions/2026-11-28-mvp-delivery-decisions.md`](decisions/2026-11-28-mvp-delivery-decisions.md).

---

## Track A — Pilot and production readiness (Phase 7 remainder)

**Goal:** Safe onboarding of real clinics and PHI.

### Engineering (repo)

| Item | Priority | Acceptance |
| --- | --- | --- |
| Playwright smoke for critical UI path | High | Auth → practice → patient → demographics approve (or equivalent) under `playwright-tests/` |
| Expand API tests where smoke is thin | Medium | Membership revoke, concurrent demographic approve, ICD retire with references |
| Session cookie production profile | High | `Secure`, `SameSite`, TTL documented in `api/src/env.ts` + deploy runbook |
| CORS locked to FE origin per env | High | Staging/prod configs verified |
| Rate limits beyond login | Medium | Invite abuse, patient search (if needed) |
| Audit log export or SIEM hook | Low | Product decision; minimum read API already exists |
| Performance baselines | Medium | Patient directory search, clinical record list — document targets in `docs/dev/` |
| Accessibility pass on app shell + forms | Medium | WCAG-oriented checklist; fix blocking issues |

**Commands:** `npm run typecheck`, `npm run test:api`, `npm run smoke`, `npm run smoke:security`, `npm run smoke:negatives`

### Operations and compliance (mostly non-repo)

| Item | Owner | Reference |
| --- | --- | --- |
| TLS termination | DevOps | [`architecture/security-baseline.md`](architecture/security-baseline.md) |
| Encryption at rest (Postgres) | DevOps | Hosting choice |
| Backup + restore drill | DevOps | [`pilot-readiness.md`](dev/pilot-readiness.md) |
| Error monitoring / alerting | DevOps | Not in repo |
| NPC / DPA legal review | Legal | Plan §9 (archive) |
| Incident response | Ops | `docs/incidents/` when needed |
| UAT script with clinic staff | Product | From `docs/usage/` guides |
| MFA for doctors | Product/Eng | Recommended pre-prod; not in MVP UI |

---

## Track B — MVP stubs and product polish

**Goal:** Replace dev-only behavior and close known gaps before pilot embarrassment.

| Item | Priority | Notes |
| --- | --- | --- |
| Transactional email (verify + invite) | High | Replace register auto-verify and invite toast token |
| Bulk official ICD-10 import / version metadata | Medium | Plan had import batches; today `db:seed-icd10` sample only |
| Demographics UI parity | Low | Request history / before-after if not already complete in browser |
| Clinical record UX | Low | Diagnosis picker polish, empty states, amendment reason visibility |
| Audit UI | Low | Filters, pagination hardening; export if required for pilot |
| Membership revoked → in-flight demographic requests | Low | Documented gap in business-rules ADR; decide cancel vs orphan |
| Pharmacist role | Defer | No dedicated workflows in MVP |
| Patient portal account linking | Post-MVP | Patient accounts exist (welcome page only); linking to `patient_profiles` still excluded |

**Known traps:** [`docs/usage/known-issues.md`](usage/known-issues.md)

---

## Track C — Foundation and repo hygiene (ex-Phase 0)

**Goal:** Align repo with long-term layout without blocking pilot.

| Item | Priority | Notes |
| --- | --- | --- |
| Package rename `medicore-fe/` + `medicore-be/` | Low | Transitional: root FE + `api/` works |
| `api/AGENTS.md` / split agent entry by package | Low | Root `AGENTS.md` remains canonical for now |
| Design tokens audit (no ad hoc hex) | Medium | Tailwind theme vs brand constants |
| Shared UI kit completion | Medium | Modal, table patterns, loading/empty — extend as modules need |
| CI pipeline (typecheck + test:api + smoke on PR) | High | Plan §3.5 direction; not wired in repo yet |
| Production deploy checklist | High | Staging → `main` only; env parity |

---

## Track D — Explicitly post-MVP (do not build without design doc)

Unless product re-prioritizes, treat these as **out of scope**:

- Patient portal beyond the welcome page (record linking, demographic self-service with doctor approval)
- Appointments / scheduling automation
- Billing and payments
- Pharmacy dispensing workflows
- Laboratory integrations
- Multi-branch enterprise administration
- Cross-practice clinical record sharing

Schema may already allow extension; new tables or policy changes need an ADR or design doc.

---

## Documentation maintenance (ongoing)

Not a one-time phase — apply on every change:

| Rule | Where |
| --- | --- |
| One `module.md` per business module | `docs/modules/<name>/module.md` |
| Browser steps separate from API | `docs/usage/` |
| Update index rows when adding guides | `docs/README.md`, `docs/usage/README.md` |
| Agent definition of done | [`docs/ai/documentation-rules.md`](ai/documentation-rules.md) |

Module doc template: [`ai/documentation-rules.md`](ai/documentation-rules.md).

---

## Suggested order (next 4–6 weeks)

1. **Track A:** CI + Playwright happy path + production cookie/CORS verification  
2. **Track B:** Invitation and verification email  
3. **Track A:** Performance spot-check + a11y on shell and patient flows  
4. **Track B:** ICD bulk import (if pilot clinic needs full catalogue)  
5. **Track C:** Design token pass and shared components as you touch screens  

Re-sequence when a pilot clinic sets a hard date or legal blocks PHI.

---

## Quick reference map

| Need | Read |
| --- | --- |
| What the API does today | `docs/modules/<module>/module.md`, `docs/api/README.md` |
| How to click through in the browser | `docs/usage/` |
| Security controls vs gaps | `docs/architecture/security-baseline.md` |
| Business rule defaults | `docs/decisions/` |
| Deferred blueprint checklist | `docs/not-yet-done.md` |
| Schema as implemented | `docs/database/README.md`, `api/src/db/schema.ts` |