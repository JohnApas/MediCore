# Development workflow

**Last updated:** 2026-11-28  
**Status:** Active

## Git branches and environments

```text
feature/*  →  staging (development)  →  main (production)
```

| Branch | Environment | Purpose |
| --- | --- | --- |
| `feature/*` (or similar) | Local / PR | Short-lived work branched from `staging` |
| `staging` | Development | Integration branch; all feature work merges here first |
| `main` | Production | Promoted only from `staging` |

Rules:

1. **Branch from `staging`.** Start every feature/fix from the latest `staging`.
2. **Merge to `staging` only.** Feature branches open PRs into **`staging`**, never into `main`.
3. **Promote `staging` → `main`.** The only allowed merge into `main` is from **`staging`**.
4. Emergency fixes still land on `staging`, verify, then promote `staging` → `main`.
5. Enforcement: GitHub branch protection (no direct pushes to `main` / `staging` where possible) plus [`.github/workflows/protect-main.yml`](../../.github/workflows/protect-main.yml) which fails any PR to `main` whose head is not `staging`.

Branching detail (historical): [archive/MEDICORE-implementation-plan.md §3.4](../archive/MEDICORE-implementation-plan.md).

## Commit messages

Commits must be **meaningful** and **detailed enough** that a reviewer can
understand what changed and why without reading the full diff.

### Required shape

1. **Subject (first line):** imperative summary, ~72 characters or less.
   Prefer a type prefix: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`,
   `style`, `perf`, or `ci`.
2. **Blank line**, then a **body** that states:
   - **What** changed (modules, surfaces, APIs, docs)
   - **Why** (bug, plan phase, design doc, hardening)
   - **Notable details** when useful (permissions, schema, migrations,
     breaking behavior, tests added, docs updated)

### Rules

- Never use vague subjects alone: `update`, `fix`, `wip`, `changes`,
  `misc`, or empty bodies for non-trivial work.
- One logical change per commit when practical; do not bundle unrelated
  features.
- If docs or tests must stay in sync with the code (plan §13), mention
  that they were updated in the body.
- Do not commit secrets (`.env`, credentials, tokens).
- Agents: only create a commit when the user asks; when they do, follow
  this section and inspect `git status` / `git diff` / recent `git log`
  before writing the message.

### Examples

```text
feat(patients): add practice-scoped patient search

Add list + filter API and UI under the patients module so staff can
find patients only within practices they belong to. Wire TanStack Query
hooks and BaseTable columns. Update docs/modules/patients workflows and
permissions; add Playwright happy-path search scenario.
```

```text
fix(demographics): block submit when required fields are empty

Draft demographic requests could reach FOR_APPROVAL with missing
required fields because client-only checks were skipped on retry.
Enforce the same Zod schema on the API and surface field errors in the
form. Add regression test for empty submit after retry.
```

```text
docs(ai): document staging-first branching and commit standards

Align development-workflow with GitHub protection and require detailed
commit bodies so agents and humans leave a clear change history.
```

## Agent workflow

1. Read `AGENTS.md` and [`docs/README.md`](../README.md).
2. **Project-sized or ambiguous work:** use `.cursor/skills/design-doc/SKILL.md` —
   write `docs/design/YYYY-MM-DD-<topic>-design.md`, get user approval, then plan,
   then code.
3. **Module or polish work:** read `docs/modules/<module>/module.md` and
   [`development-roadmap.md`](../development-roadmap.md); update module docs in the same change.
   Do not use `docs/archive/MEDICORE-implementation-plan.md` for planning.
4. When committing (only if the user asks), follow **Commit messages** above.
5. Do not start duplicate dev servers if one is already running locally.

## Local commands

```bash
npm run dev       # Vite, port 5173
npm run build
npm run typecheck
```