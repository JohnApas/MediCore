# Database

**Last updated:** 2026-11-28  
**Status:** Implemented (Phase 1–6 tables)

## Engine

PostgreSQL 16 (see root `docker-compose.yml`, host port **5433**).

## Schema source

Drizzle schema: `api/src/db/schema.ts`.

Phase 1–6 tables:

- Identity: `persons`, `users`, `doctor_profiles`, `patient_profiles`
- Practice: `practices`, `practice_doctors`, `practice_staff_memberships`, `practice_invitations`
- Patients: `patient_demographics_versions`, `patient_demographic_change_requests`, `patient_demographic_change_items`, `patient_number_sequences`, `doctor_patient_relationships`
- Medical history: `patient_medical_histories`, `patient_medical_history_change_logs`
- Clinical: `clinical_records`, `clinical_record_versions`, `clinical_diagnoses`
- ICD-10: `icd10_codes`, `icd10_change_logs`
- Platform: `sessions`, `audit_logs`

## Migrations

```bash
npm run db:push        # dev schema sync (drizzle-kit push)
npm run db:migrate     # when SQL migrations exist under api/drizzle/
```

Do not apply ad-hoc production schema changes; commit Drizzle/sql migrations under source control.