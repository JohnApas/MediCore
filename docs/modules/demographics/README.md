# Demographics (approval workflow)

**Status:** Implemented (Phase 3 baseline)  
**Phase:** 3

## Purpose

Staff and doctors propose patient demographic edits; assigned doctors approve or deny. Approved snapshots versioned in `patient_demographics_versions`.

## Workflow

`draft` → `for_approval` → `approved` | `denied`

## Entry points

| Surface | Location |
| --- | --- |
| Frontend | `src/app/patients/PatientDemographicsEditPage.tsx`, `src/app/approvals/` |
| API | `/api/v1/patients/:id/demographic-requests`, `/api/v1/demographic-requests/:id`, `/api/v1/approvals/demographics` |

## Related docs

- [workflows.md](workflows.md) · [permissions.md](permissions.md) · [api.md](api.md) · [changelog.md](changelog.md)

## Changelog

See [changelog.md](changelog.md).