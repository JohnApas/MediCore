# MEDICORE documentation

**Last updated:** 2026-11-28  
**Status:** Active index

Start here. Humans and coding agents should read this before changing behavior
they do not already understand.

## Read order

1. Root [`AGENTS.md`](../AGENTS.md) or [`CLAUDE.md`](../CLAUDE.md)
2. [`MEDICORE-implementation-plan.md`](../MEDICORE-implementation-plan.md) for phase scope
3. This index → the folder that matches your task
4. [`docs/modules/<module>/`](modules/) when editing that module
5. [`docs/design/`](design/) only for **approved** project-sized specs

## Folders

| Folder | What goes here |
| --- | --- |
| [`architecture/`](architecture/) | System shape, security overview, frontend conventions |
| [`database/`](database/) | ERD, data dictionary, migration conventions (as implemented) |
| [`api/`](api/) | API conventions and error handling |
| [`modules/`](modules/) | Per-module workflows, rules, API, permissions, tests |
| [`design/`](design/) | Approved design docs (`YYYY-MM-DD-topic-design.md`) |
| [`usage/`](usage/) | How to drive the product in a browser (local/dev) |
| [`ai/`](ai/) | Agent workflow, branching, documentation rules |
| [`decisions/`](decisions/) | Architecture decision records |
| [`incidents/`](incidents/) | Dated incident notes (create when needed) |
| [`archive/`](archive/) | Retired docs — keep, do not maintain |

## Index

### architecture/

| Doc | Covers | Status |
| --- | --- | --- |
| [system-overview.md](architecture/system-overview.md) | Logical FE/API/DB split | Implemented (Phase 1–2 API) |

### ai/

| Doc | Covers | Status |
| --- | --- | --- |
| [development-workflow.md](ai/development-workflow.md) | Git, staging, agent gates | Active |
| [documentation-rules.md](ai/documentation-rules.md) | Module docs + definition of done | Summary → plan §13 |

### usage/

| Doc | Covers | Status |
| --- | --- | --- |
| [00-access.md](usage/00-access.md) | Local dev, API + app shell | Active |
| [authentication/workflows.md](modules/authentication/workflows.md) | Login, register, account types | Active |

### modules/

| Module folder | Phase (plan) | Status |
| --- | --- | --- |
| [authentication/](modules/authentication/) | Phase 0–1 | Implemented (baseline) |
| [practices/](modules/practices/) | Phase 1 | Implemented (baseline) |
| [staff/](modules/staff/) | Phase 1 | Implemented (baseline) |
| [patients/](modules/patients/) | Phase 2 | Implemented (baseline) |
| [demographics/](modules/demographics/) | Phase 2–3 | Not started |
| [icd10/](modules/icd10/) | Phase 4 | Not started |
| [medical-history/](modules/medical-history/) | Phase 5 | Not started |
| [clinical-records/](modules/clinical-records/) | Phase 5–6 | Not started |
| [audit/](modules/audit/) | Cross-cutting | Not started |

See [modules/README.md](modules/README.md) for required files per module.

### design/

| Doc | Covers | Status |
| --- | --- | --- |
| _(none yet)_ | Use design-doc skill before project-sized builds | — |

## Conventions

- Filenames: kebab-case. Design: `YYYY-MM-DD-slug-design.md`. Incidents: `YYYY-MM-DD-slug.md`.
- Mark status: **Implemented**, **Planned**, or **Deprecated** when confusion is possible.
- Add a row to this index for every new maintained doc.
- Module documentation is canonical under `docs/modules/`, not under `src/`.