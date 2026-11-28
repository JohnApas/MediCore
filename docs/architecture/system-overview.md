# System overview

**Last updated:** 2026-11-28  
**Status:** MVP baseline — separate FE + `api/` (BE); optional future rename
`medicore-fe/` + `medicore-be/` ([Track C](../development-roadmap.md#track-c--foundation-and-repo-hygiene-ex-phase-0))

## Logical architecture

```text
React + TypeScript (Vite)
        │
        │ HTTPS / JSON /api/v1
        ▼
Hono API (`api/`)
  ├── Authentication
  ├── Authorization / policy
  ├── Domain services (patients, practices, clinical, …)
  └── Audit
        │
        ▼
PostgreSQL
```

The frontend must **not** connect directly to PostgreSQL.

## Frontend conventions

- Module routes under `src/app/<module>/`
- Shared UI: shadcn/ui + atomic design layers
- Brand palette only (see `src/utilities/constants/brand.ts` and `src/index.css`)

## Multi-tenancy model

Access is **practice-scoped**. Staff see data only for practices they belong to.
Clinical records are doctor-only in the initial release scope.

Roles and permissions: `api/src/lib/permissions.ts` and each
[`docs/modules/`](../modules/) `module.md` permissions section.