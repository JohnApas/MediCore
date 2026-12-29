# Entity relationship diagrams

**Last updated:** 2026-12-29  
**Status:** Implemented — matches `api/src/db/schema.ts`

Column-level detail lives in the [data dictionary](data-dictionary.md). Which
rows each workflow writes, and the status lifecycles, live in
[data flows](data-flows.md).

## Reading these diagrams

- `||` exactly one, `|o` zero or one, `o{` zero or more.
- A solid line is a real foreign key constraint in PostgreSQL.
- A dotted line is a link the **application** keeps but the database does not
  enforce (no FK constraint).
- `PK` primary key, `FK` foreign key. Every primary key is a UUID
  (`gen_random_uuid()`), except `patient_number_sequences`, whose primary key is
  `practice_id`.

## Overview

All 22 tables and their domain relationships. To stay readable, this diagram
leaves out the "who did it" columns (`created_by_user_id`,
`approved_by_user_id`, `changed_by_user_id`, and so on). Those appear in the
domain diagrams below and in [Links to `users`](#links-to-users).

```mermaid
erDiagram
    persons ||--o| users : "login account"
    persons ||--o| patient_profiles : "patient record"
    users ||--o| doctor_profiles : "doctor profile"
    users |o--o{ patient_profiles : "portal login"
    users ||--o{ sessions : "sessions"

    doctor_profiles ||--o{ practices : "owns"
    practices ||--o{ practice_doctors : "doctors"
    doctor_profiles ||--o{ practice_doctors : "member of"
    practices ||--o{ practice_staff_memberships : "staff"
    users ||--o{ practice_staff_memberships : "staff in"
    practices ||--o{ practice_invitations : "invitations"
    practices ||--o| patient_number_sequences : "patient counter"

    patient_profiles ||--o{ patient_demographics_versions : "versions"
    patient_profiles ||--o{ doctor_patient_relationships : "cared for by"
    doctor_profiles ||--o{ doctor_patient_relationships : "cares for"
    practices ||--o{ doctor_patient_relationships : "within"

    patient_profiles ||--o{ patient_demographic_change_requests : "change requests"
    practices ||--o{ patient_demographic_change_requests : "within"
    doctor_profiles ||--o{ patient_demographic_change_requests : "approver"
    patient_demographics_versions ||--o{ patient_demographic_change_requests : "base version"
    patient_demographic_change_requests ||--o{ patient_demographic_change_items : "field changes"

    patient_profiles ||--o{ patient_medical_histories : "history items"
    practices ||--o{ patient_medical_histories : "within"
    doctor_profiles ||--o{ patient_medical_histories : "recorded under"
    patient_medical_histories ||--o{ patient_medical_history_change_logs : "change log"

    patient_profiles ||--o{ clinical_records : "encounters"
    practices ||--o{ clinical_records : "within"
    doctor_profiles ||--o{ clinical_records : "authored by"
    clinical_records ||--o{ clinical_record_versions : "signed versions"
    clinical_records |o--o{ clinical_diagnoses : "diagnoses"
    icd10_codes |o--o{ clinical_diagnoses : "coded as"
    icd10_codes ||--o{ icd10_change_logs : "change log"

    users |o--o{ audit_logs : "actor"
    practices |o--o{ audit_logs : "scope"
    patient_profiles |o--o{ audit_logs : "subject"
```

## Identity and sessions

One human is one `persons` row. A login (`users`), a doctor profile and a
patient profile all hang off it, so the same person can be staff and a patient.

```mermaid
erDiagram
    persons ||--o| users : "person_id (unique)"
    persons ||--o| patient_profiles : "person_id (unique)"
    users ||--o| doctor_profiles : "user_id (unique)"
    users |o--o{ patient_profiles : "user_id (nullable)"
    users ||--o{ sessions : "user_id"

    persons {
        uuid id PK
        varchar first_name
        varchar middle_name
        varchar last_name
        varchar suffix
        date date_of_birth
        varchar gender
    }
    users {
        uuid id PK
        uuid person_id FK "unique"
        varchar email "unique"
        text password_hash
        varchar account_type "patient / doctor / staff"
        varchar license_number "staff, optional"
        varchar profile_photo_path "optional"
        varchar account_status
        timestamptz email_verified_at
        timestamptz last_login_at
    }
    doctor_profiles {
        uuid id PK
        uuid user_id FK "unique"
        varchar license_number
        varchar professional_title
        varchar profile_status
    }
    patient_profiles {
        uuid id PK
        uuid person_id FK "unique"
        uuid user_id FK "nullable"
        varchar patient_number "unique"
        uuid current_demographics_version_id "not enforced"
        varchar patient_status
    }
    sessions {
        uuid id PK
        uuid user_id FK
        text token_hash
        timestamptz expires_at
    }
```

## Practices and team

A practice is owned by a doctor. Doctors join through `practice_doctors`; staff
join through `practice_staff_memberships`, usually by accepting a
`practice_invitations` row.

```mermaid
erDiagram
    doctor_profiles ||--o{ practices : "owner_doctor_id"
    practices ||--o{ practice_doctors : "practice_id"
    doctor_profiles ||--o{ practice_doctors : "doctor_id"
    practices ||--o{ practice_staff_memberships : "practice_id"
    users ||--o{ practice_staff_memberships : "user_id"
    users |o--o{ practice_staff_memberships : "invited_by_user_id"
    practices ||--o{ practice_invitations : "practice_id"
    users ||--o{ practice_invitations : "invited_by_user_id"
    practices ||--o| patient_number_sequences : "practice_id"

    practices {
        uuid id PK
        varchar name
        uuid owner_doctor_id FK
        varchar timezone
        varchar status "active / inactive"
    }
    practice_doctors {
        uuid id PK
        uuid practice_id FK
        uuid doctor_id FK
        varchar membership_role
        varchar status
    }
    practice_staff_memberships {
        uuid id PK
        uuid practice_id FK
        uuid user_id FK
        text_array roles
        varchar status
        uuid invited_by_user_id FK
        timestamptz accepted_at
    }
    practice_invitations {
        uuid id PK
        uuid practice_id FK
        varchar email
        text_array intended_roles
        text token_hash
        uuid invited_by_user_id FK
        timestamptz expires_at
        timestamptz accepted_at
        timestamptz revoked_at
    }
    patient_number_sequences {
        uuid practice_id PK, FK
        integer last_value
    }
    doctor_profiles {
        uuid id PK
    }
    users {
        uuid id PK
    }
```

## Patients and demographics

Approved patient details are never edited in place. Each approval adds a
`patient_demographics_versions` row and moves
`patient_profiles.current_demographics_version_id` to it.

```mermaid
erDiagram
    patient_profiles ||--o{ patient_demographics_versions : "patient_id"
    patient_profiles |o..o| patient_demographics_versions : "current_demographics_version_id"
    users |o--o{ patient_demographics_versions : "approved_by_user_id"

    patient_profiles ||--o{ doctor_patient_relationships : "patient_id"
    doctor_profiles ||--o{ doctor_patient_relationships : "doctor_id"
    practices ||--o{ doctor_patient_relationships : "practice_id"
    users ||--o{ doctor_patient_relationships : "created_by_user_id"

    patient_profiles ||--o{ patient_demographic_change_requests : "patient_id"
    practices ||--o{ patient_demographic_change_requests : "practice_id"
    users ||--o{ patient_demographic_change_requests : "submitted_by_user_id"
    users |o--o{ patient_demographic_change_requests : "reviewed_by_user_id"
    doctor_profiles ||--o{ patient_demographic_change_requests : "assigned_approver_doctor_id"
    patient_demographics_versions ||--o{ patient_demographic_change_requests : "base_demographics_version_id"
    patient_demographics_versions |o--o{ patient_demographic_change_requests : "resulting_version_id"
    patient_demographic_change_requests ||--o{ patient_demographic_change_items : "change_request_id"

    patient_profiles {
        uuid id PK
        varchar patient_number
        uuid current_demographics_version_id
    }
    patient_demographics_versions {
        uuid id PK
        uuid patient_id FK
        integer version_number
        varchar first_name
        varchar last_name
        date date_of_birth
        varchar mobile_number
        varchar email
        varchar address_line_1
        varchar city_municipality
        varchar province
        varchar country_code
        uuid approved_by_user_id FK
        timestamptz approved_at
    }
    doctor_patient_relationships {
        uuid id PK
        uuid doctor_id FK
        uuid patient_id FK
        uuid practice_id FK
        varchar relationship_type
        varchar status
        date start_date
        date end_date
        uuid created_by_user_id FK
    }
    patient_demographic_change_requests {
        uuid id PK
        uuid patient_id FK
        uuid practice_id FK
        uuid submitted_by_user_id FK
        uuid assigned_approver_doctor_id FK
        uuid base_demographics_version_id FK
        uuid resulting_version_id FK
        uuid reviewed_by_user_id FK
        varchar status
        jsonb proposed_values
    }
    patient_demographic_change_items {
        uuid id PK
        uuid change_request_id FK
        varchar field_name
        jsonb old_value
        jsonb new_value
    }
```

## Medical history

```mermaid
erDiagram
    patient_profiles ||--o{ patient_medical_histories : "patient_id"
    practices ||--o{ patient_medical_histories : "practice_id"
    doctor_profiles ||--o{ patient_medical_histories : "doctor_id"
    users ||--o{ patient_medical_histories : "recorded_by_user_id"
    patient_medical_histories ||--o{ patient_medical_history_change_logs : "medical_history_id"
    users ||--o{ patient_medical_history_change_logs : "changed_by_user_id"

    patient_medical_histories {
        uuid id PK
        uuid patient_id FK
        uuid practice_id FK
        uuid doctor_id FK
        varchar history_type
        jsonb content
        varchar status
        uuid recorded_by_user_id FK
    }
    patient_medical_history_change_logs {
        uuid id PK
        uuid medical_history_id FK
        varchar action
        jsonb old_values
        jsonb new_values
        uuid changed_by_user_id FK
        text reason
    }
```

## Clinical records and ICD-10

```mermaid
erDiagram
    patient_profiles ||--o{ clinical_records : "patient_id"
    practices ||--o{ clinical_records : "practice_id"
    doctor_profiles ||--o{ clinical_records : "doctor_id"
    users ||--o{ clinical_records : "created_by_user_id"
    users |o--o{ clinical_records : "signed_by_user_id"
    clinical_records ||--o{ clinical_record_versions : "clinical_record_id"
    users ||--o{ clinical_record_versions : "changed_by_user_id"
    clinical_records |o--o{ clinical_diagnoses : "clinical_record_id"
    icd10_codes |o--o{ clinical_diagnoses : "icd10_code_id"
    users ||--o{ clinical_diagnoses : "created_by_user_id"
    icd10_codes |o..o{ icd10_codes : "parent_id"
    users |o--o{ icd10_codes : "created_by / updated_by"
    icd10_codes ||--o{ icd10_change_logs : "icd10_code_id"
    users ||--o{ icd10_change_logs : "changed_by_user_id"

    clinical_records {
        uuid id PK
        uuid patient_id FK
        uuid practice_id FK
        uuid doctor_id FK
        timestamptz encounter_date
        varchar record_type
        text chief_complaint
        text assessment
        text plan
        varchar status "draft / signed / amended"
        uuid signed_by_user_id FK
        uuid created_by_user_id FK
    }
    clinical_record_versions {
        uuid id PK
        uuid clinical_record_id FK
        integer version_number
        jsonb record_snapshot
        varchar version_type "initial / amendment"
        text amendment_reason
        uuid changed_by_user_id FK
    }
    clinical_diagnoses {
        uuid id PK
        uuid clinical_record_id FK
        uuid icd10_code_id FK
        varchar code_snapshot
        text description_snapshot
        varchar diagnosis_type
        uuid created_by_user_id FK
    }
    icd10_codes {
        uuid id PK
        varchar code
        text description
        varchar category_code
        uuid parent_id
        varchar source
        varchar source_version
        varchar status
        boolean is_custom
        timestamptz deleted_at
    }
    icd10_change_logs {
        uuid id PK
        uuid icd10_code_id FK
        varchar action
        jsonb old_values
        jsonb new_values
        uuid changed_by_user_id FK
    }
```

## Audit

`audit_logs.entity_id` can point at a row in almost any table, chosen by
`entity_type`, so it has no FK constraint. See the
[entity type map](data-dictionary.md#audit_logs).

```mermaid
erDiagram
    users |o--o{ audit_logs : "actor_user_id"
    practices |o--o{ audit_logs : "practice_id"
    patient_profiles |o--o{ audit_logs : "patient_id"

    audit_logs {
        uuid id PK
        uuid actor_user_id FK
        uuid practice_id FK
        uuid patient_id FK
        varchar entity_type
        uuid entity_id "not enforced"
        varchar action
        jsonb old_values
        jsonb new_values
        text reason
        timestamptz occurred_at
    }
```

## Links to `users`

Every column below is a real FK to `users.id` and records who did something.

| Table | Column | Nullable | Meaning |
| --- | --- | --- | --- |
| `practice_staff_memberships` | `user_id` | No | The staff member |
| `practice_staff_memberships` | `invited_by_user_id` | Yes | Doctor who sent the invite |
| `practice_invitations` | `invited_by_user_id` | No | Doctor who sent the invite |
| `patient_demographics_versions` | `approved_by_user_id` | Yes | Who approved this version (the registering user for version 1) |
| `doctor_patient_relationships` | `created_by_user_id` | No | Who linked doctor and patient |
| `patient_demographic_change_requests` | `submitted_by_user_id` | No | Who proposed the change |
| `patient_demographic_change_requests` | `reviewed_by_user_id` | Yes | Doctor who approved or denied |
| `icd10_codes` | `created_by_user_id` | Yes | Doctor who added a custom code (null for seeded codes) |
| `icd10_codes` | `updated_by_user_id` | Yes | Last doctor to change the code |
| `icd10_change_logs` | `changed_by_user_id` | No | Who made the change |
| `patient_medical_histories` | `recorded_by_user_id` | No | Who recorded the item |
| `patient_medical_history_change_logs` | `changed_by_user_id` | No | Who made the change |
| `clinical_records` | `created_by_user_id` | No | Who created the draft |
| `clinical_records` | `signed_by_user_id` | Yes | Doctor who signed |
| `clinical_record_versions` | `changed_by_user_id` | No | Who signed or amended |
| `clinical_diagnoses` | `created_by_user_id` | No | Who saved the diagnosis |
| `audit_logs` | `actor_user_id` | Yes | Who performed the audited action |
| `sessions` | `user_id` | No | Session owner |
