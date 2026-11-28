---
type: ERP Module Guide
title: Patients
description: Directory, registration, duplicate warnings, link doctor
resource: http://localhost:5173/app/patients
source: src/app/patients/
timestamp: 2026-11-28
---

# Patients

## Pages

| URL | Purpose |
| --- | --- |
| `/app/patients` | Practice-scoped directory; search, status, last 30 days, pages |
| `/app/patients/new` | Register patient; duplicate warnings while typing |
| `/app/patients/:id` | Profile, relationships, change history, activity |
| `/app/patients/:id/link-doctor` | Add doctor–patient relationship |

Requires active practice in header.