# Module documentation

Each folder under `docs/modules/<name>/` is the maintained reference for that
business module. Create or expand a folder when implementation starts for that
phase in [MEDICORE-implementation-plan.md](../../MEDICORE-implementation-plan.md).

## Required files

See [documentation-rules.md](../ai/documentation-rules.md) and plan §13.3.

At minimum when a module is first implemented:

1. `README.md` — purpose, status, entry points, links
2. `workflows.md` and `permissions.md` if users interact with it
3. `changelog.md` — dated entries

Add `tests/` when behavior must be regression-tested.

## Stub modules

Folders below contain only `README.md` placeholders until development begins:

authentication, practices, staff, patients, demographics, icd10, medical-history,
clinical-records, audit