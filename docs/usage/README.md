---
type: Index
title: MEDICORE — Usage documentation
description: Index for browser-driven guides (Phases 1–4 baseline)
resource: http://localhost:5173/
timestamp: 2026-11-28
---

# Usage documentation

**Start here:** [00-access.md](00-access.md) · [known-issues.md](known-issues.md)

Agents driving the UI should follow usage guides only (no API/DB shortcuts unless the task is API work).

## Guides

| Area | Doc | URL (local) |
| --- | --- | --- |
| Access & smoke | [00-access.md](00-access.md) | http://localhost:5173 |
| Dashboard | (welcome card after sign-in) | `/app/dashboard` |
| Account | (circle in the top bar) | `/app/account` |
| Practices | [practices.md](practices/practices.md) | `/app/practices` |
| Patients | [patients.md](patients/patients.md) | `/app/patients` |
| Demographics approval | [demographics.md](demographics/demographics.md) | `/app/patients/:id/demographics/edit` |
| ICD-10 | [icd10.md](icd10/icd10.md) | `/app/icd10` |
| Audit | [audit.md](audit/audit.md) | `/app/audit` |

## Template

New screen areas: copy [_module-guide.template.md](_module-guide.template.md).