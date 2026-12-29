---
type: ERP Module Guide
title: Demographics edits and approval
description: Doctor direct edits, staff draft with chosen approver, doctor inbox, approve or deny
resource: http://localhost:5173/app/patients
source: src/app/patients/PatientDemographicsEditPage.tsx
timestamp: 2026-12-28
---

# Demographics edits and approval

**Doctor linked to the patient**

1. Open patient → **Edit demographics**.
2. Change any field, including **Sex**.
3. Click **Save changes** (top right). A dialog asks for **Remarks** (required) → **Save changes**. The change applies immediately and appears in the patient's **Log trail** with old and new values.

**Staff (secretary, nurse, encoder)**

1. Open patient → **Edit demographics**.
2. Change any field, including **Sex**.
3. Choose the **Approver** (required). The list shows doctors of the practice you are working in who are linked to this patient; the patient's primary doctor is marked "(primary)". With one doctor it is already selected.
4. Click **Save draft** (top right). A dialog asks for **Remarks** (required) → **Save draft**. Then **Submit for approval** (also top right). Saving again shows **Update draft**, with your last remarks prefilled.
5. The chosen doctor opens **Approvals** → reviews before/after and your remarks → Approve or Deny (reason required on deny).

Staff can propose when any of their roles is secretary, nurse, or encoder (a pharmacist who is also a secretary can). Only the chosen doctor can approve.

**Sex** is required once the patient has one on record. Patients registered before sex was required may have it blank; it stays optional for them until someone sets it.

**Save changes** and **Save draft** stay disabled until you change a field. Choosing a different approver alone does not count; after a draft is saved, **Update draft** enables again once you change a field or the approver.

If no doctor in the practice is linked to the patient, the page says so and saving is disabled. Link a doctor from the patient page first.
