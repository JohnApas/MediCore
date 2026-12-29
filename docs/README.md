# MEDICORE documentation

**Last updated:** 2026-12-29  
**Status:** Active index

Start here. Humans and coding agents should read this before changing behavior
they do not already understand.

## Read order

1. Root [`AGENTS.md`](../AGENTS.md) or [`CLAUDE.md`](../CLAUDE.md)
2. [`development-roadmap.md`](development-roadmap.md) for open work and pilot gates (polish or extend)
3. [`not-yet-done.md`](not-yet-done.md) only when revisiting old blueprint backlog — not for daily agent pre-read
4. This index → the folder that matches your task
5. [`docs/modules/<module>/`](modules/) when editing that module
6. [`docs/design/`](design/) only for **approved** project-sized specs

**Ignore for planning:** `docs/archive/MEDICORE-implementation-plan.md` and root
`MEDICORE-implementation-plan.md` stub — agents use modules, roadmap, and decisions instead.

## Folders

| Folder | What goes here |
| --- | --- |
| [`architecture/`](architecture/) | System shape, security overview, frontend conventions |
| [`database/`](database/) | ERD, data dictionary, migration conventions (as implemented) |
| [`api/`](api/) | API conventions and error handling |
| [`modules/`](modules/) | Per-module `module.md` (technical); legacy split files until §13.10 merge |
| [`design/`](design/) | Approved design docs (`YYYY-MM-DD-topic-design.md`) |
| [`usage/`](usage/) | How to drive the product in a browser (local/dev) |
| [`ai/`](ai/) | Agent workflow, branching, documentation rules |
| [`decisions/`](decisions/) | Architecture decision records |
| [`incidents/`](incidents/) | Dated incident notes (create when needed) |
| [`archive/`](archive/) | Retired docs (incl. original implementation plan) — keep, do not maintain |
| [`development-roadmap.md`](development-roadmap.md) | Active execution plan after MVP feature baseline |
| [`not-yet-done.md`](not-yet-done.md) | Backlog snapshot from archived blueprint (future work) |

## Index

### architecture/

| Doc | Covers | Status |
| --- | --- | --- |
| [system-overview.md](architecture/system-overview.md) | Logical FE/API/DB split; package layout notes | Implemented (transitional: root FE + `api/`) |
| [security-baseline.md](architecture/security-baseline.md) | Pre-pilot security controls vs gaps | Active |
| [development-roadmap.md](development-roadmap.md) | Pilot, stubs, CI, post-MVP boundary | Active |

### database/

| Doc | Covers | Status |
| --- | --- | --- |
| [README.md](database/README.md) | Engine, setup, tables by domain, design rules, migrations | Implemented |
| [erd.md](database/erd.md) | Entity relationship diagrams (overview + per domain) | Implemented |
| [data-dictionary.md](database/data-dictionary.md) | Every table and column, FKs, indexes, allowed values | Implemented |
| [data-flows.md](database/data-flows.md) | Rows written per workflow; status lifecycles | Implemented |

### ai/

| Doc | Covers | Status |
| --- | --- | --- |
| [development-workflow.md](ai/development-workflow.md) | Git, staging, agent gates | Active |
| [documentation-rules.md](ai/documentation-rules.md) | Module docs + definition of done | Active |
| [playbook-adoption.md](ai/playbook-adoption.md) | digits playbook → MediCore paths | Active |

### usage/

| Doc | Covers | Status |
| --- | --- | --- |
| [README.md](usage/README.md) | Index of browser guides | Active |
| [00-access.md](usage/00-access.md) | Local dev, API + app shell | Active |
| [known-issues.md](usage/known-issues.md) | UI quirks for agents | Active |
| [practices/practices.md](usage/practices/practices.md) | Practices & staff | Active |
| [patients/patients.md](usage/patients/patients.md) | Patients | Active |
| [demographics/demographics.md](usage/demographics/demographics.md) | Demographics approval | Active |
| [icd10/icd10.md](usage/icd10/icd10.md) | ICD-10 | Active |
| [audit/audit.md](usage/audit/audit.md) | Audit logs | Active |
| [_module-guide.template.md](usage/_module-guide.template.md) | Copy for new screen-area guides | Template |
| Module workflows (see [usage README](usage/README.md)) | Per-screen browser steps | Active |

### modules/

| Module folder | Phase (plan) | Status |
| --- | --- | --- |
| Module folders under [modules/](modules/) | MVP modules | Each has **`module.md`** only |

See [modules/README.md](modules/README.md) and [documentation-rules.md](ai/documentation-rules.md).

### dev/

| Doc | Covers | Status |
| --- | --- | --- |
| [testing.md](dev/testing.md) | typecheck, smoke, `test:api` | Active |
| [pilot-readiness.md](dev/pilot-readiness.md) | Phase 7 pilot gates | Active |

### decisions/

| Doc | Covers | Status |
| --- | --- | --- |
| [2026-11-28-business-rules-baseline.md](decisions/2026-11-28-business-rules-baseline.md) | Plan §8 defaults | Accepted |
| [2026-11-28-mvp-delivery-decisions.md](decisions/2026-11-28-mvp-delivery-decisions.md) | Plan §11–§12 MVP scope | Accepted |

### design/

| Doc | Covers | Status |
| --- | --- | --- |
| [`2026-12-28-multi-role-staff-design.md`](design/2026-12-28-multi-role-staff-design.md) | One or more roles per staff membership; `hasAnyStaffRole` | Implemented |
| [`2026-12-28-direct-doctor-demographic-edits-design.md`](design/2026-12-28-direct-doctor-demographic-edits-design.md) | Sex on demographics, doctor direct edits, staff-chosen approver, required remarks, log values | Implemented |
| [`2026-12-29-account-practices-dashboard-design.md`](design/2026-12-29-account-practices-dashboard-design.md) | Dashboard landing, Account/Practices tabs, staff Approvals for invitations | Implemented |
| [`2026-12-29-account-profile-edit-design.md`](design/2026-12-29-account-profile-edit-design.md) | Account profile fields, optional staff license, profile edit modal | Implemented |
| [`2026-12-29-account-profile-picture-design.md`](design/2026-12-29-account-profile-picture-design.md) | Profile photo circle, initials, top-bar avatar, profile log trail | Implemented |

## Conventions

- Filenames: kebab-case. Design: `YYYY-MM-DD-slug-design.md`. Incidents: `YYYY-MM-DD-slug.md`.
- Mark status: **Implemented**, **Planned**, or **Deprecated** when confusion is possible.
- Add a row to this index for every new maintained doc.
- Module documentation is canonical under `docs/modules/`, not under `src/`.