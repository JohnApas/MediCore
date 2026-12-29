# Data flows and status lifecycles

**Last updated:** 2026-12-29  
**Status:** Implemented — matches `api/src/routes/*`

What each workflow writes to the database, and how status columns move. Column
detail: [data dictionary](data-dictionary.md). Diagrams: [ERD](erd.md).

"In one transaction" means all listed writes succeed or none do.

## Accounts and sessions

### Register (`POST /auth/register`)

In one transaction:

1. `persons` — name (middle name optional), date of birth, gender.
2. `users` — email (lowercase), bcrypt password hash, `account_type`,
   optional staff `license_number`, `account_status = active`, `email_verified_at = now`.
3. `doctor_profiles` — only when `account_type = doctor`; `profile_status = verified`.
4. `audit_logs` — `user` / `created`.

Then `sessions` gets a new row (14-day expiry) and the cookie is set.

A `patient` account creates **no** `patient_profiles` row. Patient profiles are
created by practice registration (below) and are not linked to a login yet.

### Profile update (`PATCH /auth/me`)

Doctor or staff only. In one transaction:

1. `persons` — first name, optional middle name, last name, date of birth, gender.
2. `doctor_profiles.license_number` for a doctor, or `users.license_number` for staff (null when cleared).
3. `audit_logs` — `user` / `updated`, with old and new name, birthday, gender, and license. A Save that changes nothing writes no audit row.

Email is not changed.

### Profile photo (`POST` / `DELETE /auth/me/photo`)

Doctor or staff only. Files live on the API host under `api/uploads/profile-photos/`.

1. `users.profile_photo_path` — set to `profile-photos/{userId}.{ext}`, or cleared on remove.
2. `audit_logs` — `user` / `updated`, with values that say the picture was updated or removed.

`GET /auth/me/photo` reads the file for the signed-in user only.

### Late doctor onboarding (`POST /auth/doctor-profile`)

1. `doctor_profiles` — new row, `profile_status = verified`.
2. `users.account_type` set to `doctor`.
3. `audit_logs` — `doctor_profile` / `created`.

### Login and logout

- Login: `users.last_login_at` updated; new `sessions` row.
- Logout: that `sessions` row deleted.
- Any request with an expired session deletes that row and is treated as signed out.

## Practices and team

### Create practice (`POST /practices`)

In one transaction:

1. `practices` — `owner_doctor_id` = caller's doctor profile, `status = active`.
2. `practice_doctors` — caller as `membership_role = owner`, `status = active`.
3. `audit_logs` — `practice` / `created`.

### Invite, accept, decline

```mermaid
stateDiagram-v2
    [*] --> open : doctor invites (7-day expiry)
    open --> open : resend (new token, expiry reset)
    open --> accepted : invitee accepts
    open --> revoked : doctor cancels
    open --> revoked : invitee declines
    open --> expired : expires_at passes
    accepted --> [*]
    revoked --> [*]
    expired --> [*]
```

`open`, `accepted`, `revoked` and `expired` are derived from `accepted_at`,
`revoked_at` and `expires_at`; `practice_invitations` has no status column.

On **accept**, in one transaction:

1. `practice_staff_memberships` — insert a new row, or update the existing row
   for that person and practice, with `roles = intended_roles`,
   `status = active`, `accepted_at = now`.
2. `practice_invitations.accepted_at` set.
3. `audit_logs` — `practice_staff_membership` / `created`.

### Staff membership status

```mermaid
stateDiagram-v2
    [*] --> active : invite accepted
    active --> suspended : doctor PATCH
    active --> revoked : doctor PATCH
    suspended --> active : doctor PATCH
    suspended --> revoked : doctor PATCH
    revoked --> active : doctor PATCH or new invite accepted
```

- `active` — full access for the member's roles.
- `suspended` — practice still listed for the member, but every practice route
  returns `403 staff_suspended`.
- `revoked` — no access; the person can be invited again.

`invited` is the column default but is never written by the API.

## Patients

### Register patient (`POST /practices/:practiceId/patients`)

In one transaction:

1. `patient_number_sequences` — upsert, `last_value + 1` for the practice.
2. `persons` — name, date of birth, gender.
3. `patient_profiles` — `patient_number`, `patient_status = active`.
4. `patient_demographics_versions` — version `1` (including `gender`), approved by the registering user.
5. `patient_profiles.current_demographics_version_id` set to that version.
6. `doctor_patient_relationships` — chosen doctor, `status = active`,
   `start_date = today`.
7. `audit_logs` — `patient` / `created`.

### Doctor–patient relationship

```mermaid
stateDiagram-v2
    [*] --> active : linked (POST /doctor-patient-relationships)
    active --> ended : doctor ends it (end_date set)
    ended --> [*]
```

Ending a relationship removes that doctor's access to the patient's clinical
data in that practice. Staff keep access while **any** active relationship for
the patient remains in the practice.

## Demographic changes

```mermaid
stateDiagram-v2
    [*] --> draft : staff proposes, picks approver
    [*] --> approved : linked doctor edits directly
    draft --> draft : creator edits
    draft --> for_approval : submitted
    for_approval --> approved : chosen doctor approves
    for_approval --> denied : chosen doctor denies (reason required)
    approved --> [*]
    denied --> [*]
```

| Step | Writes |
| --- | --- |
| Create draft | `patient_demographic_change_requests` (`status = draft`, `base_demographics_version_id` = current version, `proposed_values` = full merged snapshot, `assigned_approver_doctor_id` = chosen approver, `change_summary` = remarks); one `patient_demographic_change_items` row per changed field; `audit_logs` `created` |
| Edit draft | Request updated (approver may change); items deleted and re-inserted; `audit_logs` `updated` |
| Submit | Approver re-checked; `status = for_approval`, `submitted_at`; `audit_logs` `submitted` (records `isStale` if the current version moved, and the approver's name) |
| Approve | One transaction: new `patient_demographics_versions` row (next version number); `patient_profiles.current_demographics_version_id` moved to it; patient's `persons` row updated with the new name, suffix, date of birth and sex; request `status = approved`, `reviewed_*`, `resulting_version_id`; `audit_logs` `approved` |
| Deny | Request `status = denied`, `reviewed_*`, `decision_reason`; `audit_logs` `denied` |
| Direct edit (doctor) | One transaction: the patient profile row is locked and the form's base version checked; new version, pointer, and `persons` sync as for Approve; a request row inserted already `approved` (doctor as submitter, approver and reviewer) with its items; `audit_logs` `applied` |

Approval is refused with `409 stale_base_version` when the patient's current
version is no longer the request's base version. A direct edit is refused the
same way when the form was opened on an older version. Only the
`assigned_approver_doctor_id` doctor can approve or deny.

Every demographic audit row stores `changes` (`[{ field, from, to }]`) and the
requester's `remarks` in `new_values`, so the patient log trail can show the
values.

## Medical history

```mermaid
stateDiagram-v2
    [*] --> active : doctor records item
    active --> archived
    active --> entered_in_error
    archived --> active
    entered_in_error --> active
```

Any of the three statuses can be set through `PATCH /medical-history/:id`.

| Step | Writes |
| --- | --- |
| List | `audit_logs` `medical_history` / `viewed` (entity id = patient id) |
| Create | One transaction: `patient_medical_histories`; `patient_medical_history_change_logs` `created`; `audit_logs` `created` |
| Update / archive | One transaction: history row updated; change log `updated` or `archived` with old and new `{ content, status }`; `audit_logs` |

## Clinical records

```mermaid
stateDiagram-v2
    [*] --> draft : doctor creates
    draft --> draft : author edits
    draft --> signed : author signs (version 1, initial)
    signed --> amended : any related doctor amends (version n)
    amended --> amended : further amendment
```

| Step | Writes |
| --- | --- |
| List / view | `audit_logs` `clinical_record` / `viewed` |
| Create draft | One transaction: `clinical_records` (`status = draft`); `clinical_diagnoses` rows; `audit_logs` `created` |
| Edit draft | One transaction: record updated; diagnoses deleted and re-inserted when sent; `audit_logs` `updated` |
| Sign | One transaction: `status = signed`, `signed_by_user_id`, `signed_at`; `clinical_record_versions` version `1` (`initial`) with a full snapshot; `audit_logs` `signed` |
| Amend | One transaction: record updated, `status = amended`; diagnoses replaced when sent; `clinical_record_versions` next version (`amendment`, `amendment_reason`); `audit_logs` `amended` with old and new snapshots |

Drafts have no version rows. Signed content is preserved in
`clinical_record_versions`; the `clinical_records` row always shows the latest
content.

## ICD-10 catalogue

```mermaid
stateDiagram-v2
    [*] --> active : seeded or doctor creates
    active --> inactive : deactivated
    active --> retired : retired (deleted_at set)
    inactive --> active : reactivated
    inactive --> retired : retired (deleted_at set)
    retired --> active : reactivated (deleted_at cleared)
```

A doctor can set any of the three statuses through `PATCH /icd10/:codeId`; the
diagram shows the common paths.

| Step | Writes |
| --- | --- |
| Seed (`npm run db:seed-icd10`) | Sample `who` / `icd-10-2019` codes into `icd10_codes`, skipped if the code exists. No change log or audit |
| Create custom code | One transaction: `icd10_codes` (`status = active`, code uppercased); `icd10_change_logs` `created`; `audit_logs` `icd10_code` / `created` (no practice) |
| Update | One transaction: code updated; change log action from the status change (`updated`, `reactivated`, `deactivated`, `retired`) with full old and new rows; `audit_logs` |

Official (`is_custom = false`) descriptions cannot be edited (`403 official_readonly`).

## Audit search

`GET /audit-logs` writes its own `audit_logs` row: `audit_log` / `searched`,
with the scope (`doctor_practice` or `staff_own`) and result count.
