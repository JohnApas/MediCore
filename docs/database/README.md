# Database

**Last updated:** 2026-12-28  
**Status:** Implemented (Phase 1–6 tables, 22 tables)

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
npm run db:migrate       # apply committed migrations (api/drizzle/)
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

Schema changes ship as SQL files committed under `api/drizzle/`. Every
environment (local, staging, production) runs the same files in order, and
Drizzle records each applied file in `drizzle.__drizzle_migrations`.

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Applies migrations not yet recorded on the database |
| `npm run db:generate -- --name <change>` | Writes a new migration from the diff between `schema.ts` and the last snapshot in `api/drizzle/meta/` |
| `npm run db:baseline` | One-time: marks `0000_baseline` as applied on a database built with `db:push` (see below) |
| `npm run db:push` | Syncs a database straight from `schema.ts` with no history. Throwaway local experiments only |

### Changing the schema

1. Edit `api/src/db/schema.ts`.
2. Run `npm run db:generate -- --name <short_change_name>`.
3. Read the generated SQL. drizzle-kit guesses renames and data moves; edit the
   file when a column is renamed or data must be copied (for example a `varchar`
   to `text[]` conversion), or start from `--custom` for a hand-written migration.
4. Run `npm run db:migrate` locally, then commit the SQL file and the `meta/` changes
   together with the schema change.
5. Staging and production run `npm run db:migrate` on deploy.

Never edit a migration that has already been applied to staging or production;
add a new one instead. Do not apply ad-hoc schema changes to staging or production.

Foreign key names must fit PostgreSQL's 63-character identifier limit. When the
generated name (`<table>_<column>_<ref_table>_<ref_column>_fk`) is longer, declare
the key with `foreignKey({ name, columns, foreignColumns })` in the table's extra
config instead of `.references()`. Otherwise Postgres truncates the name and
`db:push` drops and re-creates the key on every run.

### One-time: databases built with `db:push`

`0000_baseline` creates the full schema as of 2026-12-28. Databases created
earlier with `db:push` already have those tables, so `db:migrate` would fail on
them. Bring each one in line with `schema.ts`, then record the baseline as applied:

```bash
npm run db:migrate-staff-roles   # only for databases created before 2026-12-28
npm run db:push                  # last push: must end with no data-loss prompts
npm run db:baseline              # records 0000_baseline as applied
npm run db:migrate               # applies anything newer than the baseline
```

`db:baseline` refuses to run on an empty database (use `db:migrate` there) and
does nothing on a database that already tracks migrations, so running it again is safe.

`db:migrate-staff-roles` converts the old single-role columns
(`practice_staff_memberships.role`, `practice_invitations.intended_role`) into
`roles text[]` and `intended_roles text[]`, which `db:push` cannot do without losing
data. It runs in one transaction and skips steps already applied. See
[multi-role staff design](../design/2026-12-28-multi-role-staff-design.md).

## Keeping these docs current

When `api/src/db/schema.ts` changes, update in the same change:

1. [data-dictionary.md](data-dictionary.md) — columns, defaults, indexes, allowed values.
2. [erd.md](erd.md) — any new table or foreign key.
3. [data-flows.md](data-flows.md) — when a workflow writes different rows or a status changes.
4. The affected `docs/modules/<module>/module.md` **Data model** section.
