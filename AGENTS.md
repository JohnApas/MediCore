# AGENTS.md

Guidance for coding agents working in MEDICORE.

## Project overview

MEDICORE is a multi-doctor clinic management and EMR platform for the Philippines.
Healthcare, intelligently connected. Staff work inside a **practice scope**;
clinical data is doctor-only unless a later approved policy says otherwise.

**Current codebase:** React app shell + `api/` (Hono, Drizzle, PostgreSQL).
MVP modules through clinical records are implemented; remaining work is in
[`docs/development-roadmap.md`](docs/development-roadmap.md).

**Stack (frontend):** Vite, React 19, TypeScript, Tailwind v4, shadcn/ui
(atoms / molecules / organisms / `components/ui`), React Hook Form + Zod,
TanStack Query, Zustand, TanStack Table via `BaseTable`, Lucide, Framer Motion,
`decimal.js` for money.

## Development commands

```bash
npm install
npm run dev          # http://localhost:5173
npm run build
npm run preview    # serve production build (port 4173)
npm run typecheck
```

**Do not** start `npm run dev` if Vite is already running in the integrated terminal.

## Architecture

### Project structure

```
src/
├── app/                 # one folder per business module (routes)
├── components/
│   ├── atoms/
│   ├── molecules/       # e.g. BaseTable
│   ├── organisms/
│   ├── ui/              # shadcn primitives
│   └── providers/
├── hooks/
├── types/
├── utilities/
├── lib/
└── stores/
docs/
├── modules/<module>/    # canonical module docs (not under src/)
├── design/            # approved project-sized designs
├── usage/             # browser operation guides
└── architecture/      # system references
playwright-tests/
public/
```

### Key patterns

- **Brand colors only:** teal `#36746E`, cyan `#418FAF`, blue `#3762E3`, navy
  `#101729`, white `#F9FAFC`, plus the approved red below — no other palette hues.
- **Red = `medicore-red`:** whenever "red" is requested, use `#B3453F`
  (`bg-medicore-red`, hover `medicore-red-dark` `#963A35`), never Tailwind `red-*`.
  For destructive actions (cancel, revoke, delete) use `<Button variant="destructive">`.
- **Buttons are solid:** new buttons use a filled background with white text
  (`<Button>` default teal, `variant="destructive"` red, or a solid brand color via
  `className`). Do not use the outlined `secondary` variant for new buttons.
- **Forms:** `useZodForm` + shared shadcn form controls when added.
- **Required fields get a red `*` by default:** every required field's label
 uses `<Label required>`; for a `<legend>` (radio groups, multi-select dates)
 add `<RequiredMark />` from `@/components/atoms/required-mark`. Optional
 fields get no mark. Apply this to every new or edited form without being asked.
- **Server state:** TanStack Query in `AppProviders`.
- **Client UI state:** Zustand (e.g. `ui-store`).
- **Tables:** `BaseTable` — extend, do not duplicate table chrome.
- **Money:** `decimal.js` via `src/utilities/money.ts` — never raw float math.
- **Auth / tenancy:** Enforce on the **API**; UI hiding is not security (plan §2–3).

### Git / environments

- `staging` = development integration; `main` = production.
- All work merges to **`staging` first**; production only via **`staging` → `main`**.
- Feature branches start from `staging` and open PRs into `staging` only.
- **Commits:** meaningful subject + detailed body (what / why / notable
  details). No vague messages (`update`, `fix`, `wip`). Full rules:
  [`docs/ai/development-workflow.md`](docs/ai/development-workflow.md).

## Two sources of truth

| Source | Use when |
| --- | --- |
| [`docs/development-roadmap.md`](docs/development-roadmap.md) | What to build next, pilot gates, post-MVP boundary |
| [`docs/not-yet-done.md`](docs/not-yet-done.md) | Future backlog extracted from archived blueprint (not daily polish) |
| [`docs/design/`](docs/design/) | **New** or **project-sized** change not on the roadmap |

For feature modules (auth, patients, ICD-10, …), read **`docs/modules/<module>/module.md`**.
**Do not** use [`docs/archive/MEDICORE-implementation-plan.md`](docs/archive/MEDICORE-implementation-plan.md)
for task planning, scope checks, or “is this done?” validation. Deferred blueprint
items: [`docs/not-yet-done.md`](docs/not-yet-done.md). Schema/API truth: `docs/modules/`,
[`docs/database/README.md`](docs/database/README.md), and `api/src/db/schema.ts`.

## Documentation map

| Path | Use when |
| --- | --- |
| [`docs/README.md`](docs/README.md) | Finding the right document |
| [`docs/modules/<module>/`](docs/modules/) | Workflows, API, permissions for one module |
| [`docs/usage/00-access.md`](docs/usage/00-access.md) | Running the app locally in the browser |
| [`docs/design/*`](docs/design/) | Implementing an **approved** design doc |
| [`docs/development-roadmap.md`](docs/development-roadmap.md) | Open work, pilot readiness, post-MVP |

Module code does **not** live under `src/*/docs/`. Module docs live under
`docs/modules/`. Optional `src/app/<module>/AGENTS.md` may only **point** to
`docs/modules/<module>/`.

## Agent workflow

1. Read this file → [`docs/README.md`](docs/README.md) → relevant
   `docs/modules/*` and/or [`docs/development-roadmap.md`](docs/development-roadmap.md).
2. **Non-trivial / new feature:** follow **design-doc** skill
   (`.cursor/skills/design-doc/SKILL.md`): interview → size → design doc →
   **user approval** → implementation plan → code. No product code until
   approved (reading and exploring are fine).
3. **Roadmap work:** follow [`docs/development-roadmap.md`](docs/development-roadmap.md)
   and update `docs/modules/` in the same change when behavior changes.
4. Small clear tasks (copy, rename, one-component fix) may skip a written design;
   still match existing patterns.
5. Prefer small diffs. Check `package.json` before adding dependencies.
6. Run `npm run typecheck` and `npm run build` when the change is substantive.
7. Commit only when the user asks; use the commit standards in
   [`docs/ai/development-workflow.md`](docs/ai/development-workflow.md).

## Constraints

- Never commit secrets (`.env`, credentials).
- Never invent API contracts; use `docs/modules/<module>/module.md` (API section) and `docs/api/`.
- Synthetic data only in tests and docs — no real patient identifiers.
- Keep documentation in sync with code for any affected module (plan §13.6–13.7).

## Adding a feature module (checklist)

1. `src/app/<module>/` routes and pages
2. Types under `src/types/`, shared hooks/utilities as needed
3. `docs/modules/<module>/` (README, workflows, permissions, …)
4. Authorization tests on API when backend exists
5. Playwright scenarios under `playwright-tests/` when user flows exist
6. Update [`docs/README.md`](docs/README.md) index row