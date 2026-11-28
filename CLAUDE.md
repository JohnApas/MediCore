# CLAUDE.md

Guidance for Claude Code when working in MEDICORE.

Keep this file aligned with [`AGENTS.md`](AGENTS.md) for commands, patterns,
constraints, and workflow. Deep domain content lives in
[`MEDICORE-implementation-plan.md`](MEDICORE-implementation-plan.md) and
[`docs/`](docs/) — link here, do not duplicate entire sections.

## Project overview

MEDICORE — healthcare, intelligently connected. Multi-doctor, practice-scoped
clinic management and EMR (Philippines). See **AGENTS.md** for stack and layout.

## Common commands

```bash
npm run dev
npm run build
npm run typecheck
```

Do not start the dev server if it is already running in the integrated terminal.

## Architecture

Folder map, UI stack, and git rules: **AGENTS.md**.

Index of maintained docs: [`docs/README.md`](docs/README.md).

## Design before build

For non-trivial features outside a quick task, use
`.cursor/skills/design-doc/SKILL.md` (also under `.claude/skills/`):

1. Interview or accept skip
2. Size the work
3. Write `docs/design/YYYY-MM-DD-<topic>-design.md` for projects
4. Run builder check from the skill directory
5. **No product code until the user approves**
6. Implementation plan, then code

Phased work already specified in **MEDICORE-implementation-plan.md** follows
that plan; use design-doc when the request goes beyond it.

## Documentation and testing

Follow **Documentation-first** in [`AGENTS.md`](AGENTS.md) (UI → `docs/usage/`;
API → `docs/api/` + module `api.md`). MediCore mapping of the digits playbook:
[`docs/ai/playbook-adoption.md`](docs/ai/playbook-adoption.md).

Before changing a module, read `docs/modules/<module>/` when present and the
relevant plan sections. After changes, update module docs, changelog, and test
specs per plan §13.

## Constraints

Match existing style and the five-color brand palette. Use `decimal.js` for
money. Enforce authorization server-side. Staging-first git workflow and
detailed commit messages — see `docs/ai/development-workflow.md`.