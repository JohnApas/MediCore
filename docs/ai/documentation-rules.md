# Documentation rules (summary)

**Last updated:** 2026-11-28  
**Status:** Active summary — authoritative detail in plan §13

## Where module docs live

Each business module has a folder under `docs/modules/<module>/`, not under `src/`.

Required documents (may combine when small):

- `README.md`, `workflows.md`, `business-rules.md`, `data-model.md`, `api.md`,
  `permissions.md`, `ui.md`, `integrations.md`, `troubleshooting.md`,
  `changelog.md`
- `tests/` — test plan and scenarios (link to Playwright / unit tests)

## When to update

Update module docs in the **same task** as code, schema, API, permissions, or
workflow changes. A feature is not done until docs and tests match behavior.

## Definition of done (agents)

- Relevant docs read before implementation
- Module docs and changelog updated when behavior changes
- Tests run and reported; synthetic data only

Full policy: [MEDICORE-implementation-plan.md §13](../../MEDICORE-implementation-plan.md).