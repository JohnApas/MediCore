# Implementation plan: account profile, staff license, and profile editing

From [2026-12-29-account-profile-edit-design.md](2026-12-29-account-profile-edit-design.md).

## 1. Schema

- Add nullable `users.license_number` (`varchar(64)`) in `api/src/db/schema.ts`.
- Generate and commit `api/drizzle/0003_users_license_number.sql` with its meta snapshot.
- Apply locally with `npm run db:migrate`.

## 2. API

- `POST /auth/register`: trim optional `middleName`; empty becomes null. Staff may send `licenseNumber` (3 to 64 characters). Store it on `users`. Doctors still require a license on `doctor_profiles`. Patients ignore a license.
- `GET /auth/me`: include staff `user.licenseNumber` (`null` when empty). Doctor license stays on `doctorProfile`.
- `PATCH /auth/me`: signed-in doctor or staff only (`requireAuth()`, patients get `403`). Updates first name, optional middle name, last name, birthday, gender, and license. Ignores email. Doctor license cannot be blank. Staff license may be cleared to null. Writes one `audit_logs` row: `user` / `updated`, with old and new name, birthday, gender, and license.

## 3. Register UI

- Optional **Middle name** for patient, doctor, and staff. No required mark.
- **PRC license number** for doctors (required) and staff (optional).

## 4. Account UI

- Profile on `/app/account` lists first name, middle name, last name, email, birthday, gender, and license. Missing middle name, birthday, gender, or license shows as a dash.
- **Edit** opens a modal. Email is a disabled field. **Cancel** and **Save** are solid buttons. Save writes immediately and refreshes `/auth/me`.

## 5. Docs

Update authentication, audit, and practices usage; `docs/usage/00-access.md`; data dictionary, ERD, and data flows; `docs/api/README.md`; design index. Mark the design Implemented when the UI is in.

## 6. Verify

`npm run typecheck` and `npm run build`. Browser: register with optional middle name; staff license optional; Account shows the new fields; Edit modal Cancel and Save; email stays disabled.
