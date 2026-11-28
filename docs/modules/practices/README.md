# Practices

**Status:** Implemented (Phase 1 baseline)  
**Phase:** 1

## Purpose

Doctor-owned workspaces, practice switcher data, and practice settings.

## Entry points

| Surface | Location |
| --- | --- |
| Frontend | `src/app/practices/`, `src/stores/practice-store.ts` |
| API | `GET/POST /api/v1/practices`, `GET/PATCH /api/v1/practices/:id` |

## Changelog

- 2026-11-28: Create/list practices; owner doctor membership row on create.