# System overview

**Last updated:** 2026-11-28  
**Status:** Phase 1–4 baseline — separate FE + `api/` (BE); normative names
`medicore-fe/` + `medicore-be/` in [plan §3.5](../../MEDICORE-implementation-plan.md#35-repository-layout-separate-frontend-and-backend-packages)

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
- Brand palette only (see plan §3.1 and `src/index.css`)

## Multi-tenancy model

Access is **practice-scoped**. Staff see data only for practices they belong to.
Clinical records are doctor-only in the initial release scope.

Detail: [MEDICORE-implementation-plan.md §2–3](../../MEDICORE-implementation-plan.md).