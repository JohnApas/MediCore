# Account profile fields, staff license, and profile editing

**Status:** Implemented, 2026-12-29.

## Intent

Account Profile currently shows first and last name, email, and a doctor
license. People need to see the rest of what they entered at registration,
and to correct a typo without asking anyone else. Staff also need a place to
record a PRC license. Nurses and pharmacists often have one. Secretaries and
encoders often do not, so the staff license stays optional. Some people have
no middle name, so middle name stays optional at registration and on profile
edit.

## Goals

- Profile on `/app/account` shows first name, middle name, last name, email,
  birthday, gender, and license.
- A missing license shows as a dash. A missing middle name, birthday, or
  gender also shows as a dash.
- Registration for every account type shows an optional Middle name field.
- Doctor registration still requires a PRC license.
- Staff registration shows the same License field, and it is optional.
- Email stays visible as a disabled field. It cannot be changed here, and it
  cannot be blank.
- First name, middle name, last name, birthday, gender, and license can be
  edited.
- Editing opens a modal, not a separate page. The modal has Cancel and Save.
- Save writes the account immediately. There is no approval step.
- On Save, first name, last name, birthday, gender, and email must each have
  a value. None of those fields may be empty, null, or blank. Older accounts
  that still show a dash for birthday or gender must fill those fields before
  Save succeeds.
- Middle name may stay blank on Save. Clearing it stores null, and Profile
  shows a dash.

## Non-goals

- Changing email or password.
- Letting a doctor clear their license.
- Showing or editing Account for patient users. A patient who opens
  `/app/account` is already sent to the patient Dashboard by `AppShell`. That
  redirect stays as it is.
- Verifying a license with PRC.
- Adding a suffix field.
- Making middle name required on patient clinic records. That stays a
  patients-module rule.

## Constraints

- Brand colors, solid buttons, required-field marks, and existing modal
  patterns stay as in `AGENTS.md`. Optional fields get no required mark.
- Doctor license remains on `doctor_profiles`. Staff license needs its own
  store, because staff have no doctor profile.
- Authorization stays on the API. A user may edit only their own profile.
- Schema changes ship as a committed migration under `api/drizzle/`.
- `persons.middle_name` is already nullable. It stays nullable.

## Decisions

### Profile display

The Profile card lists First name, Middle name, Last name, Email, Birthday,
Gender, and License. Birthday uses the stored date in a readable form. Gender
uses the same Male / Female labels as registration. License is the doctor
license, or the staff license when one exists, otherwise a dash. A missing
middle name, birthday, or gender is a dash.

An Edit button on the card opens the modal. This button is a builder call on
placement. It sits on the Profile card.

### Staff license storage

This is a builder call. Add nullable `users.license_number` (`varchar(64)`).
Staff registration and staff profile edits write that column. Doctor licenses
stay on `doctor_profiles` and are not copied onto `users`. `/auth/me` returns
the staff license for staff users so Profile can show it.

A staff license, when present, uses the same 3 to 64 character rule as doctors.
Blank means no license.

### Registration

The register form shows **Middle name** with no required mark, for patient,
doctor, and staff accounts. A blank middle name is stored as null. A filled
middle name uses the same 120-character limit as `persons.middle_name`. The
register API already accepts optional `middleName`. The form starts sending
it.

Staff see **PRC license number** with no required mark. Doctors keep the
required field. The register API accepts an optional staff `licenseNumber` and
stores it on the user. A doctor without a license is still rejected.

### Editing

The modal uses the same kinds of controls as registration for first name,
middle name, last name, birthday, gender, and license. Email is shown as a
disabled field with the current address. Cancel closes without saving. Save
sends one update for the signed-in user.

The modal and the API refuse a blank, null, or whitespace-only first name,
last name, birthday, or gender. Middle name may be blank. Whitespace-only
middle name is treated as blank and stored as null. Email is not sent as an
editable value. The API ignores any email in the body and keeps the stored
address.

Doctor Save rejects a blank or too-short license. Staff Save accepts a blank
license and stores null. Invalid birthday or gender is rejected the same way
as registration: a real calendar date, not in the future, and Male or Female.

The API records one audit row for the save. This is a builder call, matching
practice updates. The row uses `entity_type` `user`, `entity_id` of the
signed-in user, and action `updated`. `old_values` and `new_values` hold first
name, middle name, last name, birthday, gender, and license. Email is omitted
because it does not change. The data dictionary map for `user` adds `updated`
beside `created`.

## Left to the builder

- Modal title and field order, as long as email is disabled and Cancel / Save
  are both present and solid.
- Register field order, as long as Middle name is present and optional for
  every account type.
- Birthday display format on the Profile card.
- Exact `/auth/me` and update payload names, documented in the authentication
  module.
- Whether the update lives on a new auth route or an existing one, as long as
  only the signed-in user can change their own profile.
- Documentation updates in the same change: authentication module, usage
  access guide, data dictionary, ERD if the identity diagram lists user
  columns, and the design index.

## Success

A patient, doctor, or staff member can register with or without a middle
name. A doctor opens Account, sees first name, middle name, last name,
birthday, gender, and license, opens Edit in a modal, fixes a name typo, and
Save updates Profile. Middle name can be left blank or cleared. If birthday
or gender is still a dash, Save stays blocked until those fields are filled.
A staff member registers with no license, sees a dash, later adds a license
in the same modal, then can clear it back to a dash. Email stays visible,
filled, and disabled. Cancel leaves Profile unchanged.
