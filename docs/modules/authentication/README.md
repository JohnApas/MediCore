# Authentication

**Status:** Implemented (Phase 1 baseline)  
**Phase:** 1

## Purpose

Account registration, login, sessions, and current-user context for practice-scoped workflows.

## Canonical docs (read first)

| Doc | Use when |
| --- | --- |
| [workflows.md](workflows.md) | **Login, register, account types, session flow** |
| [api.md](api.md) | Auth endpoints and request bodies |
| [changelog.md](changelog.md) | Dated behavior changes |

## Entry points

| Surface | Location |
| --- | --- |
| Frontend | `src/app/auth/`, `src/hooks/use-me.ts` |
| Agent pointer | `src/app/auth/AGENTS.md` |
| API | `POST /api/v1/auth/*`, `GET /api/v1/auth/me` |
| Account type constants | `src/utilities/constants/registration-account-types.ts` (+ API mirror) |

## Related

- Staff invitations and practice roles: [staff module](../staff/)
- Local dev: [usage/00-access.md](../../usage/00-access.md)