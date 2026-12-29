# Data dictionary

**Last updated:** 2026-12-29  
**Status:** Implemented — matches `api/src/db/schema.ts`

Every table and column in the MediCore PostgreSQL database. Diagrams:
[ERD](erd.md). Which workflow writes which rows: [data flows](data-flows.md).

## Conventions used by every table

| Convention | Detail |
| --- | --- |
| Primary keys | `uuid`, default `gen_random_uuid()` (Drizzle `defaultRandom()`). Only `patient_number_sequences` differs (PK is `practice_id`). |
| Timestamps | `timestamptz` (`timestamp with time zone`). `created_at` / `updated_at` default `now()`. The API sets `updated_at` explicitly on every update; there are no triggers. |
| Status and type columns | Plain `varchar`, not PostgreSQL enums. Allowed values are enforced by Zod schemas in `api/src/routes/*` and listed below. |
| Flexible payloads | `jsonb` (`content`, `proposed_values`, `old_values` / `new_values`, `record_snapshot`). |
| Foreign keys | Default `NO ACTION` on delete and update. Nothing cascades, so a parent row cannot be deleted while children reference it. The API never hard-deletes clinical or patient data. |
| Practice scope | Practice-scoped tables carry `practice_id`. Authorization is enforced in the API (`api/src/lib/permissions.ts`), not by row-level security. |
| History | Changes to demographics, clinical records, medical history and ICD-10 are recorded in version or change-log tables that are only ever inserted into. |

Column type shorthand: `varchar(n)` = `character varying(n)`, `text[]` = PostgreSQL text array.

---

## Identity

### `persons`

One row per real human, whether they are a user, a patient, or both. Holds the
person's current name and birth details.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `first_name` | `varchar(120)` | No | | |
| `middle_name` | `varchar(120)` | Yes | | |
| `last_name` | `varchar(120)` | No | | |
| `suffix` | `varchar(32)` | Yes | | e.g. Jr., III |
| `date_of_birth` | `date` | Yes | | Set at registration; nullable for older rows |
| `gender` | `varchar(32)` | Yes | | `male` or `female` (`api/src/lib/genders.ts`) |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Referenced by: `users.person_id`, `patient_profiles.person_id`.

> For patients, `patient_demographics_versions` is the history and source of
> truth. Every new version (approved request or a doctor's direct edit) also
> copies `first_name`, `middle_name`, `last_name`, `suffix`, `date_of_birth`
> and `gender` onto `persons` in the same transaction (`syncPersonFromVersion`),
> so the two always match. Patient screens read the current demographics
> version, which also holds contact and address fields that `persons` lacks.

### `users`

A login account.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `person_id` | `uuid` | No | | FK `persons.id`; unique |
| `email` | `varchar(320)` | No | | Unique; stored lowercase |
| `password_hash` | `text` | Yes | | bcrypt hash, 12 rounds (`api/src/lib/password.ts`) |
| `account_type` | `varchar(32)` | No | `'staff'` | `patient`, `doctor`, `staff`. Becomes `doctor` after late doctor onboarding |
| `license_number` | `varchar(64)` | Yes | | Optional staff PRC license. Doctors keep theirs on `doctor_profiles` |
| `profile_photo_path` | `varchar(255)` | Yes | | Relative path of the optional profile photo under `api/uploads/`. Null when the person has no photo |
| `account_status` | `varchar(32)` | No | `'active'` | Login is refused unless `active`. Only `active` is written today |
| `email_verified_at` | `timestamptz` | Yes | | Set at registration (no email verification flow yet) |
| `last_login_at` | `timestamptz` | Yes | | Updated on each login |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Indexes: `users_email_unique` (`email`), `users_person_unique` (`person_id`).

### `doctor_profiles`

Professional details for a user who is a doctor. Clinical tables reference this
table (`doctor_id`), not `users`.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | No | | FK `users.id`; unique |
| `license_number` | `varchar(64)` | No | | Professional license number; required for doctor registration |
| `professional_title` | `varchar(64)` | Yes | | e.g. MD |
| `profile_status` | `varchar(32)` | No | `'pending'` | The API writes `verified` on creation; `pending` is the column default only |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Indexes: `doctor_profiles_user_unique` (`user_id`).

### `patient_profiles`

A person registered as a patient. Patients are global (not owned by one
practice); access goes through `doctor_patient_relationships`.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `person_id` | `uuid` | No | | FK `persons.id`; unique |
| `user_id` | `uuid` | Yes | | FK `users.id`. Reserved for a patient portal login; no route sets it yet |
| `patient_number` | `varchar(64)` | No | | Unique. Format `MC-<year>-<first 8 hex of practice id>-<6-digit sequence>` (`api/src/lib/patient-number.ts`) |
| `current_demographics_version_id` | `uuid` | Yes | | Points to the current `patient_demographics_versions.id`. **No FK constraint**; kept correct by the API |
| `patient_status` | `varchar(32)` | No | `'active'` | Only `active` is written today |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Indexes: `patient_profiles_patient_number_unique`, `patient_profiles_person_unique`.

---

## Platform

### `sessions`

Server-side login sessions behind the `medicore_session` cookie.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | No | | FK `users.id` |
| `token_hash` | `text` | No | | SHA-256 hex of `<token>:<SESSION_SECRET>` (`api/src/lib/tokens.ts`); the raw token is never stored |
| `expires_at` | `timestamptz` | No | | 14 days after login |
| `created_at` | `timestamptz` | No | `now()` | |

Rows are deleted on logout and when an expired session is presented. There is
no background cleanup job, so expired rows that are never presented again stay
until removed manually.

### `audit_logs`

Append-only trail of sensitive actions across all modules. Written through
`writeAudit` (`api/src/lib/audit.ts`), usually inside the same transaction as
the change.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `actor_user_id` | `uuid` | Yes | | FK `users.id` |
| `practice_id` | `uuid` | Yes | | FK `practices.id`. Null for actions with no practice (account, ICD-10) |
| `patient_id` | `uuid` | Yes | | FK `patient_profiles.id` when the action concerns a patient |
| `entity_type` | `varchar(64)` | No | | See map below |
| `entity_id` | `uuid` | No | | Row the action applies to. **No FK constraint** (polymorphic) |
| `action` | `varchar(64)` | No | | See map below |
| `old_values` | `jsonb` | Yes | | Summary of the state before |
| `new_values` | `jsonb` | Yes | | Summary of the state after |
| `reason` | `text` | Yes | | User-supplied reason, when the action takes one |
| `request_id` | `uuid` | Yes | | Reserved; not filled today |
| `ip_address` | `varchar(64)` | Yes | | Reserved; not filled today |
| `user_agent` | `text` | Yes | | Reserved; not filled today |
| `occurred_at` | `timestamptz` | No | `now()` | |

Indexes: `audit_practice_occurred_idx` (`practice_id, occurred_at, id`),
`audit_actor_occurred_idx` (`actor_user_id, occurred_at, id`),
`audit_entity_idx` (`entity_type, entity_id`).

Entity type map (what `entity_id` points to):

| `entity_type` | `entity_id` points to | Actions written |
| --- | --- | --- |
| `user` | `users.id` | `created`, `updated` (profile Save: name, birthday, gender, license; photo upload, replace, or remove) |
| `doctor_profile` | `doctor_profiles.id` | `created` |
| `practice` | `practices.id` | `created`, `updated` |
| `practice_invitation` | `practice_invitations.id` | `created`, `resent`, `cancelled`, `declined` |
| `practice_staff_membership` | `practice_staff_memberships.id` | `created` (invite accepted), `updated` |
| `patient` | `patient_profiles.id` | `created` |
| `doctor_patient_relationship` | `doctor_patient_relationships.id` | `created`, `updated` (ended) |
| `demographic_request` | `patient_demographic_change_requests.id` | `created`, `updated`, `submitted`, `approved`, `denied`, `applied` (doctor's direct edit). `new_values` holds `fields`, `changes` (`[{ field, from, to }]`), `remarks`, and on `created` / `updated` / `submitted` the chosen `approverDoctorId` and `approverName` |
| `medical_history` | `patient_medical_histories.id`; for `viewed`, the **patient** id | `viewed`, `created`, `updated`, `archived` |
| `clinical_record` | `clinical_records.id`; for list `viewed`, the **patient** id | `viewed`, `created`, `updated`, `signed`, `amended` |
| `icd10_code` | `icd10_codes.id` | `created`, `updated`, `reactivated`, `deactivated`, `retired` |
| `audit_log` | the searched **practice** id | `searched` |

---

## Practices and team

### `practices`

A clinic. All patient-facing work happens inside a practice.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `name` | `varchar(200)` | No | | |
| `owner_doctor_id` | `uuid` | No | | FK `doctor_profiles.id`. The doctor who created it |
| `timezone` | `varchar(64)` | No | `'Asia/Manila'` | IANA zone |
| `status` | `varchar(32)` | No | `'active'` | `active`, `inactive`. When inactive, staff keep read access but cannot change anything; doctors are unaffected |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

### `practice_doctors`

Which doctors belong to which practice.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `doctor_id` | `uuid` | No | | FK `doctor_profiles.id` |
| `membership_role` | `varchar(32)` | No | | `owner` is written when a doctor creates a practice. No route adds other doctors yet |
| `status` | `varchar(32)` | No | `'active'` | Only `active` rows grant access |
| `created_at` | `timestamptz` | No | `now()` | |

Indexes: `practice_doctors_unique` (`practice_id, doctor_id`).

### `practice_staff_memberships`

Non-doctor team members of a practice and their roles.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `user_id` | `uuid` | No | | FK `users.id` |
| `roles` | `text[]` | No | | One or more of `secretary`, `nurse`, `pharmacist`, `encoder` (`api/src/lib/practice-staff-roles.ts`). De-duplicated and stored in that fixed order |
| `status` | `varchar(32)` | No | `'invited'` | `active`, `suspended`, `revoked`. Accepting an invite writes `active`; `invited` is the column default only. Suspended staff get `403 staff_suspended` |
| `invited_by_user_id` | `uuid` | Yes | | FK `users.id` |
| `accepted_at` | `timestamptz` | Yes | | When the invite was accepted |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Indexes: `practice_staff_unique` (`practice_id, user_id`) — one row per person per
practice; `practice_staff_practice_created_idx` (`practice_id, created_at, id`) for
the paged team list.

### `practice_invitations`

Email invitations for staff to join a practice.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `email` | `varchar(320)` | No | | Invitee email, lowercase. Not an FK: the invitee may not have an account yet |
| `intended_roles` | `text[]` | No | | Roles granted on acceptance (same values as `roles`) |
| `token_hash` | `text` | No | | SHA-256 hex of the invite token plus `SESSION_SECRET`; replaced on resend |
| `invited_by_user_id` | `uuid` | No | | FK `users.id` |
| `expires_at` | `timestamptz` | No | | 7 days after creation or the last resend |
| `accepted_at` | `timestamptz` | Yes | | Set when accepted |
| `revoked_at` | `timestamptz` | Yes | | Set when the doctor cancels **or** the invitee declines |
| `created_at` | `timestamptz` | No | `now()` | |

An invitation is **open** while `accepted_at` and `revoked_at` are null and
`expires_at` is in the future.

Indexes: `practice_invitations_email_created_idx` (`email, created_at, id`),
`practice_invitations_practice_created_idx` (`practice_id, created_at, id`).

### `patient_number_sequences`

Per-practice counter used to generate `patient_profiles.patient_number`.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `practice_id` | `uuid` | No | | PK and FK `practices.id` |
| `last_value` | `integer` | No | `0` | Last number issued. Incremented with an atomic upsert inside the patient registration transaction |

---

## Patients and demographics

### `patient_demographics_versions`

Every approved version of a patient's details. Insert-only.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `patient_id` | `uuid` | No | | FK `patient_profiles.id` |
| `version_number` | `integer` | No | | 1 at registration, then +1 per approval or doctor's direct edit |
| `first_name` | `varchar(120)` | No | | |
| `middle_name` | `varchar(120)` | Yes | | |
| `last_name` | `varchar(120)` | No | | |
| `suffix` | `varchar(32)` | Yes | | |
| `date_of_birth` | `date` | Yes | | |
| `gender` | `varchar(32)` | Yes | | `male` or `female`, labelled **Sex**. Migration `0002` copied it from `persons` into older versions; blank for patients registered before sex was required. Once set it cannot be cleared |
| `mobile_number` | `varchar(32)` | Yes | | |
| `email` | `varchar(320)` | Yes | | Contact email (not a login) |
| `address_line_1` | `varchar(200)` | Yes | | |
| `city_municipality` | `varchar(120)` | Yes | | |
| `province` | `varchar(120)` | Yes | | |
| `country_code` | `varchar(2)` | No | `'PH'` | ISO 3166-1 alpha-2 |
| `approved_by_user_id` | `uuid` | Yes | | FK `users.id`. For version 1, the user who registered the patient; for a direct edit, the doctor who made it |
| `approved_at` | `timestamptz` | No | | |
| `created_at` | `timestamptz` | No | `now()` | |

Indexes: `patient_demographic_version_unique` (`patient_id, version_number`),
`patient_demographics_patient_idx` (`patient_id`).

### `doctor_patient_relationships`

Which doctor cares for which patient in which practice. This is the main
access-control table for patient data: staff can see a patient when **any**
active relationship exists in the practice; a doctor needs their **own**
relationship.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `doctor_id` | `uuid` | No | | FK `doctor_profiles.id` |
| `patient_id` | `uuid` | No | | FK `patient_profiles.id` |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `relationship_type` | `varchar(32)` | No | `'primary'` | `primary`, `consulting`, `referred`, `other`. Any active type makes the doctor a choosable approver for staff demographic changes; `primary` is listed first |
| `status` | `varchar(32)` | No | `'active'` | `active`, `ended`. Permission checks also accept `pending` for doctors, but no route writes it |
| `start_date` | `date` | No | | |
| `end_date` | `date` | Yes | | Set when ended |
| `created_by_user_id` | `uuid` | No | | FK `users.id` |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Indexes: `doctor_patient_doctor_idx`, `doctor_patient_patient_idx`,
`doctor_patient_practice_idx`. There is no unique constraint; the API refuses a
second **active** relationship for the same doctor, patient and practice
(`409 duplicate_relationship`).

### `patient_demographic_change_requests`

A change to a patient's details: a staff request reviewed by a doctor, or a
doctor's direct edit stored as already `approved`.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `patient_id` | `uuid` | No | | FK `patient_profiles.id` |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `submitted_by_user_id` | `uuid` | No | | FK `users.id`. Creator of the request |
| `assigned_approver_doctor_id` | `uuid` | No | | FK `doctor_profiles.id`. Chosen by the requester: a doctor active in this practice with an active link to the patient. Re-checked on submit. For a direct edit, the editing doctor |
| `base_demographics_version_id` | `uuid` | No | | FK `patient_demographics_versions.id`. Version the change was based on; approval fails with `409 stale_base_version` if it is no longer current |
| `status` | `varchar(32)` | No | `'draft'` | `draft`, `for_approval`, `approved`, `denied` |
| `proposed_values` | `jsonb` | No | | Full merged snapshot of all demographic fields after the change |
| `change_summary` | `text` | Yes | | **Remarks**: why the change is made. Required by the API on draft create, draft update and direct edit; older rows may be empty |
| `submitted_at` | `timestamptz` | Yes | | |
| `reviewed_by_user_id` | `uuid` | Yes | | FK `users.id` |
| `reviewed_at` | `timestamptz` | Yes | | |
| `decision_reason` | `text` | Yes | | Required on deny, optional on approve |
| `resulting_version_id` | `uuid` | Yes | | FK `patient_demographics_versions.id`. Version created on approval |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

Editable fields (keys of `proposed_values`, `api/src/lib/demographics.ts`):
`firstName`, `middleName`, `lastName`, `suffix`, `dateOfBirth`, `gender`,
`mobileNumber`, `email`, `addressLine1`, `cityMunicipality`, `province`,
`countryCode`.

Indexes: `demo_change_patient_idx` (`patient_id`),
`demo_change_practice_status_idx` (`practice_id, status`),
`demo_change_approver_idx` (`assigned_approver_doctor_id, status`).

### `patient_demographic_change_items`

One row per field changed by a request. Replaced whenever a draft is edited.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `change_request_id` | `uuid` | No | | FK `patient_demographic_change_requests.id` |
| `field_name` | `varchar(64)` | No | | One of the editable field names above |
| `old_value` | `jsonb` | Yes | | Value in the base version |
| `new_value` | `jsonb` | Yes | | Proposed value |
| `created_at` | `timestamptz` | No | `now()` | |

Indexes: `demo_change_items_request_idx` (`change_request_id`).

---

## Medical history

Doctor-only data. Staff and patient accounts cannot read or write it.

### `patient_medical_histories`

Background items for a patient within a practice.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `patient_id` | `uuid` | No | | FK `patient_profiles.id` |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `doctor_id` | `uuid` | No | | FK `doctor_profiles.id`. Doctor who recorded it |
| `history_type` | `varchar(32)` | No | | `medical`, `surgical`, `family`, `social`, `allergy`, `medication`, `other` |
| `content` | `jsonb` | No | | See content shape below |
| `status` | `varchar(32)` | No | `'active'` | `active`, `archived`, `entered_in_error` |
| `recorded_by_user_id` | `uuid` | No | | FK `users.id` |
| `recorded_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

`content` shape (`api/src/routes/medical-history.ts`; all keys optional, extra
keys allowed): `title`, `notes`, `source` (`patient_reported` or `clinician`,
default `clinician`), `substance`, `reaction`, `severity`, `medicationName`,
`dose`, `frequency`, `conditionName`, `procedureName`, `relationship`,
`onsetDate`.

Indexes: `med_hist_patient_practice_idx` (`patient_id, practice_id`),
`med_hist_type_status_idx` (`history_type, status`).

### `patient_medical_history_change_logs`

Insert-only log of every change to a history item.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `medical_history_id` | `uuid` | No | | FK `patient_medical_histories.id` |
| `action` | `varchar(32)` | No | | `created`, `updated`, `archived` |
| `old_values` | `jsonb` | Yes | | `{ content, status }` before |
| `new_values` | `jsonb` | Yes | | `{ content, status }` after (plus `historyType` on create) |
| `changed_by_user_id` | `uuid` | No | | FK `users.id` |
| `changed_at` | `timestamptz` | No | `now()` | |
| `reason` | `text` | Yes | | |

Indexes: `med_hist_change_item_idx` (`medical_history_id`).

---

## Clinical records

Doctor-only data.

### `clinical_records`

One encounter note. Editable only while `draft`; after signing, changes go
through amendments.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `patient_id` | `uuid` | No | | FK `patient_profiles.id` |
| `practice_id` | `uuid` | No | | FK `practices.id` |
| `doctor_id` | `uuid` | No | | FK `doctor_profiles.id`. Authoring doctor; only they can edit or sign the draft |
| `encounter_date` | `timestamptz` | No | | |
| `record_type` | `varchar(32)` | No | | `consultation`, `follow_up`, `procedure`, `other` |
| `chief_complaint` | `text` | Yes | | Max 8000 chars (API) |
| `history_of_present_illness` | `text` | Yes | | Max 8000 chars (API) |
| `physical_examination` | `text` | Yes | | Max 8000 chars (API) |
| `assessment` | `text` | Yes | | Max 8000 chars (API) |
| `plan` | `text` | Yes | | Max 8000 chars (API) |
| `status` | `varchar(32)` | No | `'draft'` | `draft`, `signed`, `amended` |
| `signed_by_user_id` | `uuid` | Yes | | FK `users.id` |
| `signed_at` | `timestamptz` | Yes | | |
| `created_by_user_id` | `uuid` | No | | FK `users.id` |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |

The row always holds the **latest** content. History is in `clinical_record_versions`.

Indexes: `clinical_records_patient_practice_idx` (`patient_id, practice_id`),
`clinical_records_status_idx` (`status`).

### `clinical_record_versions`

Insert-only snapshots taken at signing and at each amendment.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `clinical_record_id` | `uuid` | No | | FK `clinical_records.id` |
| `version_number` | `integer` | No | | 1 at signing, then +1 per amendment |
| `record_snapshot` | `jsonb` | No | | `encounterDate`, `recordType`, the five narrative fields, `status`, and `diagnoses[]` (`icd10CodeId`, `codeSnapshot`, `descriptionSnapshot`, `diagnosisType`, `notes`) |
| `version_type` | `varchar(32)` | No | | `initial` (signing) or `amendment` |
| `amendment_reason` | `text` | Yes | | Required for amendments |
| `changed_by_user_id` | `uuid` | No | | FK `users.id` |
| `changed_at` | `timestamptz` | No | `now()` | |

Indexes: `clinical_record_versions_unique` (`clinical_record_id, version_number`),
`clinical_record_versions_record_idx` (`clinical_record_id`).

### `clinical_diagnoses`

Current diagnoses on a record. The code and description are copied in when
saved, so later catalogue edits do not change existing records.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `clinical_record_id` | `uuid` | Yes | | FK `clinical_records.id`. Always set by the API |
| `icd10_code_id` | `uuid` | Yes | | FK `icd10_codes.id`. Null when the diagnosis was entered as free code + description |
| `code_snapshot` | `varchar(32)` | No | | Uppercased code |
| `description_snapshot` | `text` | No | | |
| `diagnosis_type` | `varchar(32)` | No | | `primary`, `secondary`, `differential`, `history` |
| `notes` | `text` | Yes | | Max 2000 chars (API) |
| `created_by_user_id` | `uuid` | No | | FK `users.id` |
| `created_at` | `timestamptz` | No | `now()` | |

Saving diagnoses on a draft or an amendment **deletes and re-inserts** all rows
for the record. Earlier diagnosis sets survive only inside
`clinical_record_versions.record_snapshot`.

Indexes: `clinical_diagnoses_record_idx` (`clinical_record_id`).

---

## ICD-10

### `icd10_codes`

Shared diagnosis code catalogue (not practice-scoped). Holds seeded official
codes and doctor-added custom codes.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `code` | `varchar(32)` | No | | Stored uppercase |
| `description` | `text` | No | | Editable only when `is_custom` is true |
| `category_code` | `varchar(32)` | Yes | | e.g. `I10-I16` |
| `parent_id` | `uuid` | Yes | | Intended parent code in the same table. **No FK constraint**; not used yet |
| `source` | `varchar(64)` | No | `'local'` | `who` for seeded codes; `local` or `custom` for doctor-added codes |
| `source_version` | `varchar(64)` | Yes | | e.g. `icd-10-2019`; `custom` when a doctor omits it |
| `status` | `varchar(32)` | No | `'active'` | `active`, `inactive`, `retired`. Search defaults to `active` |
| `is_custom` | `boolean` | No | `true` | True when `source` is `local` or `custom` |
| `created_by_user_id` | `uuid` | Yes | | FK `users.id`. Null for seeded codes |
| `updated_by_user_id` | `uuid` | Yes | | FK `users.id` |
| `created_at` | `timestamptz` | No | `now()` | |
| `updated_at` | `timestamptz` | No | `now()` | |
| `deleted_at` | `timestamptz` | Yes | | Set when status becomes `retired`; cleared otherwise (soft delete) |

Indexes: `icd10_source_version_code` unique (`source, source_version, code`),
`icd10_code_idx` (`code`), `icd10_status_idx` (`status`).

### `icd10_change_logs`

Insert-only log of catalogue changes.

| Column | Type | Null | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `uuid` | No | `gen_random_uuid()` | PK |
| `icd10_code_id` | `uuid` | No | | FK `icd10_codes.id` |
| `action` | `varchar(32)` | No | | `created`, `updated`, `reactivated`, `deactivated`, `retired` |
| `old_values` | `jsonb` | Yes | | Full row before |
| `new_values` | `jsonb` | Yes | | Full row after |
| `changed_by_user_id` | `uuid` | No | | FK `users.id` |
| `changed_at` | `timestamptz` | No | `now()` | |
| `reason` | `text` | Yes | | |
| `request_id` | `uuid` | Yes | | Reserved; not filled today. No FK |

Indexes: `icd10_change_code_idx` (`icd10_code_id`).

---

## Links the database does not enforce

These columns hold IDs of other rows but have no FK constraint. Only the API
keeps them consistent.

| Column | Refers to | Why no FK |
| --- | --- | --- |
| `patient_profiles.current_demographics_version_id` | `patient_demographics_versions.id` | Circular with `patient_demographics_versions.patient_id`; the profile row is created before its first version |
| `icd10_codes.parent_id` | `icd10_codes.id` | Hierarchy not implemented yet |
| `audit_logs.entity_id` | Depends on `entity_type` | Polymorphic |
| `icd10_change_logs.request_id`, `audit_logs.request_id` | Request correlation ID | Not a table row |
| `practice_invitations.email` | `users.email` (by value) | Invitee may not have an account yet |
