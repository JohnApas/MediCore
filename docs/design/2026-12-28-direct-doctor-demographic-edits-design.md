# Patient sex corrections, direct doctor edits, chosen approvers, and detailed demographic logs

**Status:** Approved, 2026-12-28 (revised the same day to add approver selection for staff)

## Intent

Patient details get entered wrong at registration and are caught later, or the
patient asks for an update. Sex is the worst case today: it is stored only on
`persons.gender`, set once at registration, and nothing in the app can change it.

Doctors also have to send their own corrections through the approval inbox,
where the patient's primary doctor (often themselves) approves them. Staff edits
need a doctor's approval because staff are not the clinician responsible for the
record. A doctor's own edit does not need a second step.

Staff work for the doctor whose practice they were invited into. When staff
change a patient's details, they choose the approver themselves, instead of the
system silently picking the patient's primary doctor. The approver is the doctor
of the practice the staff member is working in at that moment.

The patient log trail only says which fields changed ("approved the change to
contact number"). Reviewing a patient's history means opening each request to see
what the values were.

## Goals

- Sex can be corrected through the same demographics edit as every other field.
- A doctor linked to the patient applies demographic changes directly, with no
  approval step.
- Staff (secretary, nurse, encoder) changes go draft, submit for approval, then
  the doctor they chose approves or denies.
- Staff must pick the approver. Only doctors of the practice the staff member is
  working in, who are linked to the patient there, can be picked.
- Every demographic change carries remarks explaining why. Required for doctors
  and staff, on every change.
- The patient log trail shows the old and new value of each changed field and
  the remarks.

## Non-goals

- Sex values beyond `male` and `female`.
- Editing a doctor's or staff member's own account details.
- Changing clinical records written before a correction.
- Patient self-service edits.
- Adding a second doctor to a practice. Today each practice has one doctor, its
  creator. The approver rule below already handles more than one, so it keeps
  working if that is added later.
- Picking a doctor from another practice the staff member also works in.
- Changing the approver after a request is submitted.
- Rewriting log entries recorded before this change. They keep showing field
  names only, because their values were never logged.

## Who can do what

| Actor | Edit | Result | Remarks |
| --- | --- | --- | --- |
| Doctor with an active link to the patient in the practice | Any demographic field, including sex | Applied immediately | Required |
| Secretary, nurse, encoder | Any demographic field, including sex | Draft, submit, the chosen approver approves or denies | Required |
| Pharmacist only | None (unchanged) | | |

The direct path needs the doctor's own `active` row in
`doctor_patient_relationships` for that patient and practice. A `pending` link,
or another doctor's link, is not enough. This is stricter than
`canViewPatientInPractice`, which lets doctors see patients with a pending link
and checks staff access first for someone who is both doctor and staff.

Someone who is both doctor and staff in the practice but has no active link of
their own takes the staff path. Who can see a patient is unchanged.

The API decides the path, not the UI. `GET /patients/:patientId` returns
`demographicsEditMode: "direct" | "draft" | "none"` for the caller, using the
same check as the direct-edit endpoint. The edit page renders from that field.

## Decisions

### Sex on the demographics version

- Add nullable `gender varchar(32)` to `patient_demographics_versions` through a
  generated migration. A custom migration step copies `persons.gender` into every
  existing version row of that patient, so history starts complete.
- The stray, unapplied `api/drizzle/0002_demographics_gender.sql`,
  `meta/0002_snapshot.json` and its `_journal.json` entry, left over from an
  aborted build, are deleted and regenerated from the schema change.
- Add `gender` to `DEMOGRAPHIC_FIELDS`. Values are validated against
  `GENDER_VALUES` (`api/src/lib/genders.ts`). The value cannot be cleared to
  null through an edit.
- Registration has required sex for a while, but older patients have none (21
  of 41 in the local database). Sex stays optional while it is blank, so a
  phone-number fix never forces anyone to guess a patient's sex. Once a patient
  has a sex on record, the field shows a red `*` and cannot be blanked. The API
  applies the same rule: a patch may leave sex blank only if the current version
  has it blank. Setting it from blank logs as `changed sex from blank to Male`.
- Registration writes `gender` to version 1 as well as `persons`.
- `syncPersonFromVersion` also copies `gender` to `persons`.
- Patient detail (`GET /patients/:patientId`) reads sex from the current version
  instead of `persons.gender`. The response shape stays the same.
- UI label is "Sex", value labels "Male" and "Female", as in the register dialog.

### Remarks

- The existing `change_summary` column holds remarks. No new column.
- The edit form's "Summary for approver" becomes "Remarks", with a red `*`.
- The API rejects a missing or blank remarks value (`400 validation`) on draft
  create, draft update, and the new direct-edit endpoint. Submit does not
  re-check, so drafts saved before this change can still be submitted (the app
  has no way to reopen an old draft to add remarks).
- Requests already in `for_approval` when this ships can still be approved or
  denied without remarks.

### Approver for staff requests

An approver is eligible for a request when the doctor:

1. has an `active` row in `practice_doctors` for the request's practice (the
   practice the staff member is working in), and
2. has an `active` row in `doctor_patient_relationships` for that patient in
   that practice, primary or not.

Rule 2 keeps a doctor with no access to the patient from reviewing the
patient's details. With one doctor per practice today, the list holds that
practice's doctor when they are actively linked to the patient, and is empty
otherwise.

- `GET /patients/:patientId` returns `demographicsApprovers:
  [{ doctorId, displayName, isPrimary }]` for the caller's active practice when
  `demographicsEditMode` is `draft`, and an empty array otherwise.
- `POST /patients/:patientId/demographic-requests` requires `approverDoctorId`.
  The API checks eligibility and stores it in the existing
  `assigned_approver_doctor_id` column. `resolveApproverDoctorId` is no longer
  used for new drafts.
- `PATCH /demographic-requests/:id` accepts an optional `approverDoctorId`, so
  the creator can change it while the request is a draft.
- Submit re-checks that the stored approver is still eligible, because the link
  can be ended between saving and submitting. If not, submit fails and the staff
  member picks again.
- An ineligible doctor returns `400 invalid_approver`. When no doctor is
  eligible, the edit page says so and disables Save and Submit; the API returns
  the existing `400 no_approver` if called anyway.
- Approve and deny are unchanged: only the doctor in
  `assigned_approver_doctor_id` sees the request in their inbox and can decide.
- Drafts created before this change keep the approver the system assigned.
  Submit re-checks it like any other draft.

### Direct doctor edits

New endpoint: `POST /patients/:patientId/demographic-changes`, doctor only.

Body: `practiceId`, `baseDemographicsVersionId`, `proposedValues` (same shape as
drafts), `changeSummary` (remarks, required).

In one transaction:

1. Check the caller has the direct path (own active link, see above), and that
   `baseDemographicsVersionId` is still the current version. If not, return
   `409 stale_base_version`, so two edits never silently overwrite each other.
2. Build change items against the current version. No changes returns
   `400 no_changes`.
3. Insert a `patient_demographic_change_requests` row with `status = approved`,
   `submitted_by_user_id` and `reviewed_by_user_id` set to the doctor,
   `assigned_approver_doctor_id` set to the doctor's profile, `submitted_at` and
   `reviewed_at` set to now, plus its change items. This keeps every change,
   direct or approved, in the same tables.
4. Insert the next demographics version, move
   `patient_profiles.current_demographics_version_id`, call
   `syncPersonFromVersion`.
5. Write one audit entry, `entity_type = demographic_request`,
   `action = applied`, with the changes and remarks (see logging).

Callers without the direct path get `403 forbidden`. Doctors keep the draft
endpoints at the API level, but the UI does not show them when the mode is
`direct`.

A direct edit moves the current version, so any staff request still pending for
that patient becomes stale. The existing `409 stale_base_version` on approve
already covers this, and the inbox already flags stale requests.

### Logging

Audit `new_values` for `demographic_request` entries gains:

- `changes`: `[{ field, from, to }]`, the same values as the change items.
- `remarks`: the requester's remarks (the request's `change_summary`).
- `approverDoctorId` on `created`, `updated` and `submitted`.

This applies to `created`, `updated`, `submitted`, `approved`, `denied`, and the
new `applied`. The existing `fields` array stays so older readers keep working.

The audit `reason` column keeps its current meaning: the approver's optional
reason on `approved` and the required denial reason on `denied`. It stays empty
on `created`, `updated`, `submitted` and `applied`.

`describePatientActivity` uses `changes` when present and falls back to `fields`
for older entries. Field labels come from `FIELD_LABELS` with `gender` shown as
"sex". Sex values display as "Male" and "Female". An empty value displays as
"blank". Example summaries:

- Doctor direct edit: `changed sex from Female to Male and last name from Santos
  to Reyes: "Typo at registration"`
- Staff draft: `drafted a change to address from 12 Rizal St to 4 Mabini St:
  "Patient moved"`
- Staff submit: `sent the change to Dr. Cruz for approval`
- Approval: `approved the change to address from 12 Rizal St to 4 Mabini St`,
  followed by the approver's reason in quotes when one was given.
- Denial: `denied the change to address from 12 Rizal St to 4 Mabini St:
  "Proof of address needed"`, using the denial reason as today.

Approval and denial lines show the approver's text, not the requester's
remarks. The requester's remarks appear on their own `created` entry.

Visibility is unchanged: doctors see every entry for the patient in the
practice, staff see only their own.

### UI

`PatientDemographicsEditPage`:

- Adds a Sex select (Male, Female), prefilled from the current version.
  Required (`<Label required>`) only when the patient already has a sex on
  record; see "Sex on the demographics version".
- Remarks field labelled "Remarks" with `<Label required>`; the form schema
  requires a non-blank value.
- Mode `direct`: one solid "Save changes" button. It calls the direct-edit
  endpoint, then returns to the patient page. The intro text says changes apply
  immediately. No approver field.
- Mode `draft`: an "Approver" select with `<Label required>`, listing
  `demographicsApprovers` by doctor name, with "(primary)" after the patient's
  primary doctor. When exactly one doctor is eligible it is preselected. When
  none is, the page shows a message that no doctor in this practice is linked to
  the patient, and Save and Submit are disabled. An existing draft prefills its
  stored approver.
- Mode `draft` buttons: "Save draft" / "Update draft" and "Submit for approval"
  as today. The submit button becomes solid (repo rule for buttons touched in a
  change). Intro text unchanged.
- Before/after table labels fields with readable names ("Sex", "Last name")
  instead of raw keys, in this page and in `DemographicApprovalReviewPage`.

`PatientLogTrailCard` needs no change; it renders the API's summary text.

## Constraints

- Authorization on the API. The UI only hides the draft path from doctors and
  filters the approver list; the API re-checks both.
- Version insert, profile pointer, `persons` sync, request row, and audit stay in
  one transaction (plan §13).
- Schema changes ship as migrations under `api/drizzle/`, not `db:push`.
- Synthetic data only in tests and docs.

## Docs and tests to update

- `docs/modules/demographics/module.md` (workflow, approver choice, permissions,
  API, errors), `docs/modules/patients/module.md` (sex now on the version,
  `demographicsEditMode` and `demographicsApprovers` on detail).
- `docs/database/data-dictionary.md`, `data-flows.md` (new column, applied flow,
  chosen approver, audit `changes`).
- `docs/decisions/2026-11-28-business-rules-baseline.md` row "Multi-doctor
  patients" (approver is chosen by staff from eligible doctors).
- `docs/api/` and the demographics usage guide under `docs/usage/`.
- API unit tests for `describePatientActivity` with and without `changes`, and
  for approver eligibility.
- Smoke: staff draft with remarks and a chosen approver, doctor direct edit of
  sex, log text with values. Negatives: staff calling the direct-edit endpoint
  gets 403, a doctor with only a pending link gets 403 (no route writes `pending`
  yet, so this is enforced in `canEditDemographicsDirectly` but not smoke-tested), blank remarks gets 400,
  stale base on direct edit gets 409, an approver from another practice or
  without an active link to the patient gets 400 `invalid_approver`.

## Left to the builder

- Endpoint and helper names, and how to share code between approve and direct
  edit.
- The wording of the Remarks placeholder, the doctor intro text, and the
  no-eligible-approver message.
- Whether `submitted` log entries repeat the values or just name the approver.
