# Testing and smoke

**Last updated:** 2026-11-28  
**Status:** Active

## Commands

```bash
npm run typecheck    # FE + API TypeScript
npm run build        # production FE build
npm run smoke        # API Phase 1–4 smoke (needs API on :3000 + DB)
```

Prerequisites for smoke: `docker compose up -d`, `npm run db:push`, `npm run dev:api` (or `start` in another terminal).

## API smoke (Phases 1–4)

[`scripts/smoke-phases-1-4.mjs`](../../scripts/smoke-phases-1-4.mjs) exercises:

1. Doctor register → practice → staff invite  
2. Staff register → accept invite  
3. Patient register → demographic draft → submit  
4. Doctor approve → demographics applied  
5. ICD-10 search → custom code create  

Aligned with [`docs/usage/00-access.md`](../usage/00-access.md).

## Browser smoke

Manual checklist in `docs/usage/00-access.md` (steps 1–7). Automated Playwright is not yet wired.

## Module test pointers

Until `module.md` files exist, see legacy `docs/modules/<module>/` and executable tests (none for Phases 1–4 baseline yet).