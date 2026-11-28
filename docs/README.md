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
| [`modules/`](modules/) | Per-module `module.md` (technical); legacy split files until §13.10 merge |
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
| [system-overview.md](architecture/system-overview.md) | Logical FE/API/DB split; **normative package layout:** [plan §3.5](../MEDICORE-implementation-plan.md#35-repository-layout-separate-frontend-and-backend-packages) | Implemented (transitional: root FE + `api/`) |

### ai/

| Doc | Covers | Status |
| --- | --- | --- |
| [development-workflow.md](ai/development-workflow.md) | Git, staging, agent gates | Active |
| [documentation-rules.md](ai/documentation-rules.md) | Module docs + definition of done | Summary → plan §13 |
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
| [_module-guide.template.md](usage/_module-guide.template.md) | Copy for new screen-area guides | Template |
| Module workflows (see [usage README](usage/README.md)) | Per-screen browser steps | Active |

### modules/

| Module folder | Phase (plan) | Status |
| --- | --- | --- |
| [authentication/](modules/authentication/) | Phase 0–1 | Implemented (baseline) |
| [practices/](modules/practices/) | Phase 1 | Implemented (baseline) |
| [staff/](modules/staff/) | Phase 1 | Implemented (baseline) |
| [patients/](modules/patients/) | Phase 2 | Implemented (baseline) |
| [demographics/](modules/demographics/) | Phase 3 | Implemented (baseline) |
| [icd10/](modules/icd10/) | Phase 4 | Implemented (baseline) |
| [medical-history/](modules/medical-history/) | Phase 5 | Implemented (baseline) |
| [clinical-records/](modules/clinical-records/) | Phase 6 | Implemented (baseline) |
| [audit/](modules/audit/) | Cross-cutting | Not started |

See [modules/README.md](modules/README.md) and plan §13.3 for the `module.md` template.

### dev/

| Doc | Covers | Status |
| --- | --- | --- |
| [testing.md](dev/testing.md) | typecheck, `npm run smoke` | Active |

### design/

| Doc | Covers | Status |
| --- | --- | --- |
| _(none yet)_ | Use design-doc skill before project-sized builds | — |

## Conventions

- Filenames: kebab-case. Design: `YYYY-MM-DD-slug-design.md`. Incidents: `YYYY-MM-DD-slug.md`.
- Mark status: **Implemented**, **Planned**, or **Deprecated** when confusion is possible.
- Add a row to this index for every new maintained doc.
- Module documentation is canonical under `docs/modules/`, not under `src/`.