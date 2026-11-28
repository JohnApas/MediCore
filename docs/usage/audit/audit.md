---
type: ERP Module Guide
title: Audit logs
description: Practice-scoped activity the current user is allowed to see
resource: http://localhost:5173/app/audit
source: src/app/audit/
timestamp: 2026-11-28
---

# Audit logs

## Pages

| URL | Purpose |
| --- | --- |
| `/app/audit` | Search practice audit entries |
| `/app/patients/:id` | Short activity list for that patient |

## Flow

1. Select the active practice in the header.
2. Open **Audit**.
3. Filter by record type or patient id, then **Apply**.
4. **Load older** walks backward through the log.

Doctors see the practice log. Staff see only their own actions.
