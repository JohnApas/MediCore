---
title: Accessing MEDICORE locally
description: Dev server, landing page, global UI conventions
resource: http://localhost:5173/
---

# Accessing MEDICORE locally

Read this before module usage guides or Playwright-driven flows.

## Pre-flight

1. **Node:** v20+ (Node 22 recommended if Homebrew `node` fails with `simdjson`).
2. **Dependencies:** `npm install` in repo root.
3. **Frontend:** `npm run dev` → [http://localhost:5173/](http://localhost:5173/)
4. **Backend:** Not in repo yet — API workflows are **Planned**.

Do not start a second `npm run dev` if Vite is already running in the IDE terminal.

## Ground rule for usage docs

Drive the product through the **browser** like a user unless explicitly asked to
use API or database tools.

## What exists today

| Area | Route / entry | Notes |
| --- | --- | --- |
| Marketing landing | `/` | Nav, hero, features, footer |
| Auth / app shell | — | Planned (Phase 0–1) |

Logo asset: `/medicore-logo.png` in `public/`.

## Global UI conventions (frontend)

- **Composition:** atoms → molecules → organisms; primitives in `components/ui/`
- **Actions:** shadcn `Button` variants (teal primary)
- **Tables:** `BaseTable` (TanStack Table) for dense lists when modules exist
- **Colors:** MEDICORE palette only — no extra semantic grays/greens outside tokens
- **Motion:** Framer Motion on marketing sections; keep clinical views restrained

## Login

**Planned.** When auth ships, update this section with local test accounts
(synthetic only — never production credentials).