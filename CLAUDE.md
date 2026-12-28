# CLAUDE.md

Guidance for Claude Code when working in MEDICORE.

Keep this file aligned with [`AGENTS.md`](AGENTS.md) for commands, patterns,
constraints, and workflow. Deep domain content lives in
[`docs/development-roadmap.md`](docs/development-roadmap.md) and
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

Open engineering work is tracked in **`docs/development-roadmap.md`**; use
design-doc when the request goes beyond that roadmap or MVP boundary.

## Documentation and testing

Follow **Documentation-first** in [`AGENTS.md`](AGENTS.md) (UI → `docs/usage/`;
API → `docs/api/` + module `api.md`). MediCore mapping of the digits playbook:
[`docs/ai/playbook-adoption.md`](docs/ai/playbook-adoption.md).

Before changing a module, read `docs/modules/<module>/` when present and the
relevant `module.md`. After changes, update module docs and usage guides per
[`docs/ai/documentation-rules.md`](docs/ai/documentation-rules.md).

Do **not** use `docs/archive/MEDICORE-implementation-plan.md` for planning; deferred
blueprint items are in [`docs/not-yet-done.md`](docs/not-yet-done.md).

## Constraints

Match existing style and the brand palette (five colors plus approved red
`#B3453F` / `medicore-red` — use it whenever "red" is asked for). New buttons are
solid-filled, never the outlined `secondary` variant (see **AGENTS.md** key
patterns). Every required form field shows a red `*` by default
(`<Label required>` or `<RequiredMark />` in a legend) — never wait to be asked. Use `decimal.js` for
money. Enforce authorization server-side. Staging-first git workflow and
detailed commit messages — see `docs/ai/development-workflow.md`.