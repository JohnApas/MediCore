# ICD-10 catalogue

**Status:** Implemented (Phase 4 baseline)  
**Phase:** 4

## Purpose

Search diagnosis codes; doctors maintain local custom codes and retire/deactivate entries with change history.

## Entry points

| Surface | Location |
| --- | --- |
| Frontend | `src/app/icd10/` |
| API | `/api/v1/icd10` |

## Seed data

```bash
npm run db:seed-icd10
```

## Related docs

- [workflows.md](workflows.md) · [permissions.md](permissions.md) · [api.md](api.md) · [changelog.md](changelog.md)

## Changelog

See [changelog.md](changelog.md).