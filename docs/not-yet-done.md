# Not yet done (backlog from archived blueprint)

**Last updated:** 2026-11-28  
**Status:** Active — future work only; not required to polish what is already shipped

This file captures **open or partial items** that appeared in the original
[`docs/archive/MEDICORE-implementation-plan.md`](archive/MEDICORE-implementation-plan.md).
It is a snapshot for when you return to extension work, not a day-to-day spec.

## For agents and engineers

| Do | Don't |
| --- | --- |
| Polish and fix shipped features using `docs/modules/`, `docs/usage/`, and [`development-roadmap.md`](development-roadmap.md) Track B | Re-read the archived implementation plan for scope, “done?” checks, or API naming |
| Pick **new** execution items from [`development-roadmap.md`](development-roadmap.md) | Treat this file as mandatory reading every session |
| Use this file when the user explicitly asks what is still open from the old blueprint | Sync this file on every small UI tweak (update when backlog changes materially) |

**Still required:** documentation-first workflow (`AGENTS.md`), module doc updates when
behavior changes, and commit standards in [`ai/development-workflow.md`](ai/development-workflow.md).

Confirmed business defaults live in [`decisions/`](decisions/), not in the archive.

---

## MVP feature baseline — partial or stubbed

Items the blueprint listed as in-scope for pilot; core paths exist but gaps remain.

### Phase 0 (foundation)

- [ ] Package rename to `medicore-fe/` + `medicore-be/` (transitional: root FE + `api/`)
- [ ] Per-package `AGENTS.md` / split agent onboarding (UI vs API package)
- [ ] Shared UI kit completeness (modal, table, loading/empty patterns) — extend as touched
- [ ] Design-token audit (no ad hoc hex outside brand palette)
- [ ] CI on PR: typecheck + `test:api` + smoke (+ security smoke)
- [ ] Production deploy checklist and env parity (`staging` → `main` only)

### Phase 1 (identity and practices)

- [ ] Transactional **email verification** (register currently auto-verifies in dev)
- [ ] Optional transactional **staff invitation email** (product flow is in-app only today)
- [ ] Email verification / account activation UX parity with blueprint
- [ ] User profile and account settings (polish if incomplete vs plan)

### Phase 2 (patients)

- [ ] **Patient portal** account linking and verification (post-MVP; basic patient registration + welcome page shipped 2026-12-28)
- [ ] Duplicate review UX polish (warning exists; merging still not automatic — by design)
- [ ] **Delete / archive patient** (needs design doc). Agreed rule (2026-12-28): only doctors delete; staff who can register patients must send a delete request for a doctor to approve. Must write a `patient` audit row so it shows in the patient **Log trail**.

### Phase 3 (demographics)

- [ ] Before/after comparison and **request history** UI (verify parity in browser)
- [ ] Notifications when requests are submitted or decided (not in MVP)
- [ ] **Membership revoked** while demographic requests are in flight — cancel vs orphan ([`decisions/2026-11-28-business-rules-baseline.md`](decisions/2026-11-28-business-rules-baseline.md))

### Phase 4 (ICD-10)

- [ ] **Bulk official ICD-10 import** and catalogue version metadata (sample seed only)
- [ ] Optional import batch tables (blueprint)
- [ ] Source/version labels in UI (polish)

### Phase 5 (medical history)

- [ ] **Structured sub-tables** (allergies, medications, conditions, surgical/family/social) — deferred; single JSON model shipped
- [ ] Structured history sections UI vs blueprint wireframes
- [ ] History change timeline polish

### Phase 6 (clinical records)

- [ ] Optional **vitals** and **attachments** tables / UI (requirements undefined in blueprint)
- [ ] Diagnosis picker and amendment UX polish
- [ ] Empty states and signed-record presentation polish

### Phase 7 (pilot readiness)

**Engineering (repo)**

- [ ] Playwright smoke: auth → practice → patient → demographics approve (or equivalent)
- [ ] Expand API tests: membership revoke, concurrent demographic approve, ICD retire with references
- [ ] Session cookie production profile (`Secure`, `SameSite`, TTL) documented in deploy runbook
- [ ] CORS locked to frontend origin per environment
- [ ] Rate limits beyond login (invite abuse, patient search if needed)
- [ ] Audit log **export** or SIEM hook (read API exists)
- [ ] Performance baselines for patient search and clinical record lists (`docs/dev/`)
- [ ] Accessibility pass on app shell and primary forms

**Operations / compliance (mostly non-repo)**

- [ ] TLS termination, encryption at rest, backup + restore drill
- [ ] Error monitoring and alerting
- [ ] NPC / DPA legal review (blueprint §9)
- [ ] Incident response procedures (`docs/incidents/` when needed)
- [ ] UAT script with clinic staff
- [ ] MFA for doctors (recommended pre-prod; not in MVP UI)

**Blueprint acceptance themes not fully gate-checked**

- [ ] Formal role/permission matrix test suite beyond existing smoke scripts
- [ ] Cross-practice / cross-doctor isolation coverage documented as complete
- [ ] Backup restore verified in a runbook drill
- [ ] Security/privacy findings risk-accepted or resolved before PHI pilot

---

## Explicitly post-MVP (blueprint §11 — do not build without design doc)

Unless product re-prioritizes:

- Patient portal (self-service demographics with doctor approval)
- Appointments / scheduling automation
- Billing and payments
- Pharmacy dispensing workflows (**pharmacist role** has no dedicated MVP workflows)
- Laboratory integrations
- Multi-branch enterprise administration
- Cross-practice clinical record sharing (consent-aware feature)

Schema may allow extension; new policy or tables need an ADR or approved `docs/design/` doc.

---

## Documentation layout (blueprint §13 — partial adoption)

- [ ] Merge legacy per-module split files into single `module.md` where duplicates remain
- [ ] §13.10-style usage vs module split — maintain via [`ai/documentation-rules.md`](ai/documentation-rules.md)

---

## Where to work next

| Intent | Read |
| --- | --- |
| Polish implemented features | [`development-roadmap.md`](development-roadmap.md) Track B, `docs/usage/known-issues.md`, module `module.md` |
| Pilot / security / CI | [`development-roadmap.md`](development-roadmap.md) Track A |
| Repo hygiene | Track C in same roadmap |
| New product surface | Design-doc skill → `docs/design/` → approval → code |
| Schema as implemented | [`database/README.md`](database/README.md), `api/src/db/schema.ts` |

**Archived blueprint:** [`archive/MEDICORE-implementation-plan.md`](archive/MEDICORE-implementation-plan.md) — keep for human archaeology only.