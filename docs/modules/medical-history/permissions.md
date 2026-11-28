# Medical history permissions

| Actor | Read | Create | Update | Archive |
| --- | --- | --- | --- | --- |
| Doctor (active relationship) | Yes | Yes | Yes | Yes |
| Secretary / nurse / encoder / pharmacist | No | No | No | No |
| Patient user | No | No | No | No |

Enforcement: `assertDoctorOnlyPatientAccess` in `api/src/lib/permissions.ts` plus practice-scoped row checks.

Guessing a patient UUID without an authorized relationship returns **403**.