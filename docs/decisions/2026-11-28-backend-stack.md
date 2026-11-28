# Backend stack for Phase 0–2

**Status:** Accepted  
**Date:** 2026-11-28

## Context

Phase 1–2 require PostgreSQL, versioned REST APIs, server-side authorization, sessions, and audit logging. The implementation plan leaves the backend framework open.

## Decision

- **Runtime:** Node.js 20+ (matches `.nvmrc`)
- **HTTP:** [Hono](https://hono.dev/) in `api/` workspace package
- **Database:** PostgreSQL 16 (local via `docker-compose.yml`)
- **ORM / migrations:** Drizzle ORM + `drizzle-kit`
- **Validation:** Zod (shared pattern with frontend)
- **Passwords:** bcryptjs
- **Sessions:** HttpOnly cookie + `sessions` table (hashed token)

## Consequences

- Frontend proxies `/api` to the API in Vite dev (`vite.config.ts`).
- Authorization and audit run only in `api/`; React uses an API client with credentials.
- Production deployment can run API and static frontend separately; same `/api/v1` prefix.

## Alternatives considered

- NestJS: heavier than needed for initial phases.
- Direct Supabase: would diverge from plan’s explicit API/policy layer.