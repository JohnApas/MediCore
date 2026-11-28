---
type: ERP Module Guide
title: ICD-10 catalogue
description: Search, custom codes, deactivate, history
resource: http://localhost:5173/app/icd10
source: src/app/icd10/
timestamp: 2026-11-28
---

# ICD-10

1. Seed sample official codes: `npm run db:seed-icd10`.
2. **ICD-10** → search by code or description.
3. Doctors: **Add code** or open detail → edit/deactivate custom entries only.
4. Official (`isCustom: false`) rows are read-only in the API.