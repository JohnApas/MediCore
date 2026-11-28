# ICD-10 permissions

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 4 baseline)

| Action | Doctor | Staff roles |
| --- | --- | --- |
| Search / view code detail | Yes | Yes |
| View change history | Yes | Yes |
| Create custom code | Yes | No |
| Edit custom description | Yes (custom only) | No |
| Deactivate / reactivate / retire | Yes | No |
| Edit official catalogue text | No (API blocks) | No |

Doctor checks use `assertDoctorProfileForUser`; there is no practice-scoped catalogue split in this baseline (shared catalogue).

Unauthorized maintenance returns `403 doctor_required` or `403 official_readonly`.