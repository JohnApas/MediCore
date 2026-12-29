---
type: ERP Module Guide
title: Patients
description: Directory, registration, duplicate warnings, link doctor
resource: http://localhost:5173/app/patients
source: src/app/patients/
timestamp: 2026-12-28
---

# Patients

## Pages

| URL | Purpose |
| --- | --- |
| `/app/patients` | Practice-scoped directory; search, status, last 30 days, pages |
| `/app/patients/:id` | Profile, relationships, log trail (includes demographic changes) |
| `/app/patients/:id/link-doctor` | Add doctor–patient relationship |

Requires active practice in header. Each directory row shows the name as **Last name, First name Middle name** with a sex icon (blue ♂ male, pink ♀ female), and below it the first 20 characters of the address (hover for the full address), the contact number, and a status pill (red when inactive). Click any patient row in the directory to open that patient's profile. The arrow button left of the patient's name returns to the directory.

The profile's **Demographics** card shows **Birthdate** with **Age** beside it. Age is whole years, calculated from the birthdate on today's date, and shows `—` when no birthdate is on file.

The **Log trail** card lists, newest first, who did what to this patient and when — for example "Maria Santos registered the patient as P-000123", "Maria Santos drafted a change to contact number and address", "Dr. Ana Reyes approved the change to contact number and address", or "Dr. Ana Reyes linked Dr. Jose Cruz as consulting doctor". Scroll down to load older entries. Doctors see every entry; staff see only their own actions.

## Register patient

On `/app/patients`, click **Register patient** to open the **Register patient** pop-up (hidden while the practice is inactive or you are suspended). **Cancel**, Escape, or clicking outside closes it without saving; **Create patient profile** saves and opens the new patient's profile. The old `/app/patients/new` address redirects to the directory.

All fields are required (marked with a red `*`): **First name**, **Middle name**, **Last name**, **Sex** (Male or Female), **Address**, **Birthday** (Month / Day / Year), **Email address**, and **Contact number**. Missing fields show a message under each one and the profile is not created. Possible duplicates appear above the form once a name is typed.