# Patients

**Status:** Implemented (Phase 2 baseline)  
**Phase:** 2

## Purpose

Patient identities, practice-scoped directory, registration with initial approved demographics snapshot, doctor–patient relationships, duplicate candidate search (no auto-merge).

## Entry points

| Surface | Location |
| --- | --- |
| Frontend | `src/app/patients/` |
| API | `/api/v1/practices/:practiceId/patients`, `/api/v1/patients/:patientId`, relationship routes |

## Rules

- Patient profiles may exist without portal login (`user_id` null).
- Doctors see patients linked to them in the active practice; staff see patients with any active relationship in that practice.
- Access without membership or relationship returns `403` (not a silent empty list for single-patient reads).

## Related modules

Demographic **edits** after registration use the Phase 3 approval workflow — see [demographics](../demographics/README.md).

## Changelog

- 2026-11-28: Register patient, directory search, duplicate warnings, relationship link/end APIs.