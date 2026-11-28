# Documentation rules (summary)

**Last updated:** 2026-11-28  
**Status:** Active summary — authoritative detail in plan §13

## Where module docs live

Each business module has a folder under `docs/modules/<module>/`, not under `src/`.

**Canonical file:** `module.md` — one maintained file with sections (Purpose,
Workflows, Business rules, Data model, API, Permissions, Integrations,
Troubleshooting, Testing, Implementation notes). See plan §13.3 for the template.

**Browser guides:** `docs/usage/<area>/<feature>.md` for operator / E2E steps.
Agents read `docs/usage/` for UI work, not API internals inside usage guides.

**Migration:** Existing multi-file folders (`README.md`, `workflows.md`, …) remain
valid until merged into `module.md` per plan §13.10.

## When to update

Update `module.md` and affected usage guides in the **same task** as code,
schema, API, permissions, or workflow changes. Bump `last_reviewed` / usage
`timestamp` in frontmatter; do not add per-module `changelog.md`.

## Definition of done (agents)

- Relevant docs read before implementation (see **Documentation-first** in root
  [`AGENTS.md`](../../AGENTS.md))
- Sections of `module.md` and usage guides updated when behavior changes
- Index rows updated in [`docs/README.md`](../README.md) and
  [`docs/usage/README.md`](../usage/README.md) when guides are added or renamed
- Tests run and reported; synthetic data only

Playbook origin and MediCore mapping: [`playbook-adoption.md`](playbook-adoption.md).

Full policy: [MEDICORE-implementation-plan.md §13](../../MEDICORE-implementation-plan.md).