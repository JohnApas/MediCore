# Module documentation

Each folder under `docs/modules/<name>/` is the maintained reference for that
business module. Create or expand a folder when implementation starts for that
phase in [MEDICORE-implementation-plan.md](../../MEDICORE-implementation-plan.md).

## Canonical layout (plan §13)

**Default:** one `module.md` per module with all technical sections.

When a module is first implemented:

1. `module.md` — full section template in plan §13.3
2. Matching guide under `docs/usage/` if users interact with screens (plan §13.3)
3. Optional `api-contract.md` only for large integrator surfaces (plan §13.2)

**During migration:** legacy files (`README.md`, `workflows.md`, `api.md`, …)
may remain until merged per plan §13.10 cheat sheet. Do not add new split files.

## Stub modules

Folders below may contain legacy split docs or stubs until migration to
`module.md`:

authentication, practices, staff, patients, demographics, icd10,
medical-history, clinical-records, audit