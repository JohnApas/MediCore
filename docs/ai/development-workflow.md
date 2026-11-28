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

Full text: [MEDICORE-implementation-plan.md §3.4](../../MEDICORE-implementation-plan.md).

## Agent workflow

1. Read `AGENTS.md` and [`docs/README.md`](../README.md).
2. **Project-sized or ambiguous work:** use `.cursor/skills/design-doc/SKILL.md` —
   write `docs/design/YYYY-MM-DD-<topic>-design.md`, get user approval, then plan,
   then code.
3. **Phased module work:** follow the implementation plan and maintain
   `docs/modules/<module>/`.
4. Do not start duplicate dev servers if one is already running locally.

## Local commands

```bash
npm run dev       # Vite, port 5173
npm run build
npm run typecheck
```