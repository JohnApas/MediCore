# Database

**Last updated:** 2026-12-28  
**Status:** Implemented (Phase 1–6 tables, 23 tables)

MediCore stores everything in one PostgreSQL database, accessed only by the
`api/` service through Drizzle ORM. The frontend never connects to it directly.

## Documents in this folder

| Doc | Use it for |
| --- | --- |
| [erd.md](erd.md) | Entity relationship diagrams: overview plus one diagram per domain |
| [data-dictionary.md](data-dictionary.md) | Every table and column: type, nullability, default, foreign key, allowed values, indexes |
| [data-flows.md](data-flows.md) | Which rows each workflow writes, and the status lifecycles |

## Engine and local setup

| Item | Value |
| --- | --- |
| Engine | PostgreSQL 16 (`postgres:16-alpine`, root `docker-compose.yml`) |
| Host port | **5433** (container 5432) |
| Database / user | `medicore` / `medicore` (local dev password in `docker-compose.yml`) |
| Connection | `DATABASE_URL` in `api/.env` |
| Driver | `postgres` (postgres.js), pool of 10 (`api/src/db/client.ts`) |
| Schema source of truth | `api/src/db/schema.ts` |

```bash
docker compose up -d     # start Postgres
npm run db:push          # sync schema to the database
npm run db:seed-icd10    # optional: sample ICD-10 codes
```

## Tables by domain

| Domain | Tables | Purpose |
| --- | --- | --- |
| Identity | `persons`, `users`, `doctor_profiles`, `patient_profiles` | One row per human in `persons`; logins, doctor details and patient records hang off it |
| Practice | `practices`, `practice_doctors`, `practice_staff_memberships`, `practice_invitations`, `patient_number_sequences` | Clinics, who belongs to them, staff invites, patient-number counters |
| Patients | `patient_demographics_versions`, `patient_demographic_change_requests`, `patient_demographic_change_items`, `doctor_patient_relationships` | Versioned patient details, the approval workflow for changing them, and which doctor cares for which patient |
| Medical history | `patient_medical_histories`, `patient_medical_history_change_logs` | Allergies, medications, past conditions and so on, with a change log |
| Clinical | `clinical_records`, `clinical_record_versions`, `clinical_diagnoses` | Encounter notes, signed and amended versions, diagnoses |
| ICD-10 | `icd10_codes`, `icd10_change_logs` | Shared diagnosis code catalogue with a change log |
| Platform | `sessions`, `audit_logs` | Login sessions and the system-wide audit trail |

## Design rules

- **One human, one `persons` row.** A person can hold a login, a doctor profile
  and a patient profile at once.
- **Clinical tables reference `doctor_profiles`, not `users`.** "Who did it"
  columns (`created_by_user_id`, `approved_by_user_id`, …) reference `users`.
- **Practice scope.** Practice-scoped rows carry `practice_id`; access is
  enforced in the API (`api/src/lib/permissions.ts`), not by row-level security.
- **History is append-only.** Demographics, clinical records, medical history
  and ICD-10 changes are kept in version or change-log tables.
- **No cascading deletes.** Every FK uses the default `NO ACTION`.
- **Statuses are `varchar`, not enums.** Allowed values are enforced by Zod in
  the routes and listed in the [data dictionary](data-dictionary.md).
- **Some links are not enforced by FK constraints**:
  `patient_profiles.current_demographics_version_id`, `icd10_codes.parent_id`,
  `audit_logs.entity_id`. See
  [data dictionary](data-dictionary.md#links-the-database-does-not-enforce).

## Migrations

```bash
npm run db:push        # dev schema sync (drizzle-kit push)
npm run db:migrate     # when SQL migrations exist under api/drizzle/
```

There are no committed SQL migrations yet (`api/drizzle/` does not exist), so
local databases are kept in sync with `db:push`. Generate migrations with
`npm run db:generate -w @medicore/api` before production use.

### One-time: staff roles to role lists (2026-12-28)

Databases created before 2026-12-28 store one staff role per row
(`practice_staff_memberships.role`, `practice_invitations.intended_role`). The
schema now uses `roles text[]` and `intended_roles text[]`. `db:push` cannot
convert those columns without losing data, so run this first:

```bash
npm run db:migrate-staff-roles   # copies role → roles, intended_role → intended_roles
npm run db:push
```

The script runs in one transaction and skips steps already applied, so running it
again is safe. See [multi-role staff design](../design/2026-12-28-multi-role-staff-design.md).

Do not apply ad-hoc production schema changes; commit Drizzle/sql migrations under source control.

## Keeping these docs current

When `api/src/db/schema.ts` changes, update in the same change:

1. [data-dictionary.md](data-dictionary.md) — columns, defaults, indexes, allowed values.
2. [erd.md](erd.md) — any new table or foreign key.
3. [data-flows.md](data-flows.md) — when a workflow writes different rows or a status changes.
4. The affected `docs/modules/<module>/module.md` **Data model** section.
