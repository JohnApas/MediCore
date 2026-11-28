# MEDICORE --- Implementation Plan

## Frontend UI/UX, PostgreSQL Database Design, and Phased Module Delivery

**Product:** MEDICORE\
**Tagline:** Healthcare, intelligently connected.\
**Frontend:** React\
**Database:** PostgreSQL\
**Document status:** Initial implementation blueprint\
**Scope covered in this version:** User and practice relationships,
staff access, ICD-10 management, patient registration and demographic
approvals, and patient medical history / clinical records.

------------------------------------------------------------------------

## 1. Product direction and design principles

MEDICORE is a multi-doctor, multi-specialty clinic management and
electronic medical records platform. It should support independent
doctors, doctors who share staff, patients who consult multiple doctors,
and practices that may grow into clinics or multi-branch organizations.

The first implementation should be designed as a **multi-tenant,
relationship-based application** rather than assuming that one doctor
owns every user or patient record.

### Core principles

1.  **A person is not the same thing as an account or a role.** One
    person may have one login and several relationships or roles in
    MEDICORE.
2.  **Access is scoped.** Staff access must be granted for a specific
    doctor or practice. Being a secretary for Doctor A must not
    automatically grant access to Doctor B's patients.
3.  **Patients can have multiple doctors.** Each doctor-patient
    relationship is explicit and independently permissioned.
4.  **Clinical data is protected.** Medical history and clinical records
    are doctor-only in this initial scope. Do not expose these records
    to staff or patient accounts unless a later, explicitly approved
    requirement changes the policy.
5.  **Sensitive changes are traceable.** Demographic edits, approval
    decisions, ICD-10 changes, and clinical-record activity must produce
    durable audit events.
6.  **Approval is a workflow, not a status field alone.** Keep the
    submitted change, reviewer, decision, timestamps, and before/after
    values.
7.  **Prefer soft deletion and version history for clinical/reference
    data.** Avoid permanently deleting data that may be needed for
    patient safety, audit, or legal retention.
8.  **Enforce authorization in the backend.** Hiding a React button is
    not a security control.

### Important terminology

-   **Person:** A real individual represented in the system.
-   **User account:** Credentials and authentication identity used to
    sign in.
-   **Doctor profile:** A professional profile linked to a user account.
-   **Patient profile:** A patient identity and demographic record. A
    patient may also have a user account for future portal access.
-   **Practice:** A doctor-owned workspace or clinic context. The
    initial release can treat each doctor's workspace as a practice,
    while allowing a practice to have multiple doctors later.
-   **Staff membership:** A scoped assignment that lets a staff user
    work for one or more doctors/practices.
-   **Doctor-patient relationship:** A link that authorizes a doctor to
    manage a patient's care within the permitted scope.
-   **Audit event:** An append-only record of an action or change.

------------------------------------------------------------------------

# 2. Roles, relationships, and access model

## 2.1 Recommended account and profile model

Do not create separate login tables for doctors, secretaries, nurses,
pharmacists, encoders, and patients. Use one `users` table for
authentication and separate profile / membership tables for their
MEDICORE relationships.

A user may have more than one role in different contexts. For example: -
A secretary can work for Doctor A and Doctor B. - A nurse can work for
one doctor and also have a patient account for their own care. - A
doctor can be a patient of another doctor. - A patient can have
relationships with multiple doctors from different specialties.

A person should not need multiple accounts just because they have
different roles.

### Suggested roles for the first release

  -------------------------------------------------------------------------
  Role                    Typical responsibility    Initial access
  ----------------------- ------------------------- -----------------------
  Doctor                  Owns or manages a         Own practice, assigned
                          practice; provides care   patients, clinical
                                                    records, approvals,
                                                    ICD-10 maintenance

  Secretary               Scheduling and            Assigned practice(s);
                          administrative            patient demographics
                          coordination              workflow; no
                                                    clinical-record access

  Nurse                   Patient intake and        Assigned practice(s);
                          permitted                 demographic workflow;
                          administrative/clinical   no clinical-record
                          support                   access in this initial
                                                    scope

  Pharmacist              Medication-related        Assigned practice(s);
                          workflows                 no clinical-record
                                                    access in this initial
                                                    scope

  Encoder                 Data encoding and         Assigned practice(s);
                          administrative support    demographic workflow;
                                                    no clinical-record
                                                    access

  Patient                 Own identity and future   Own profile and
                          patient-facing features   explicitly released
                                                    patient-facing
                                                    information only
  -------------------------------------------------------------------------

**Scope note:** Pharmacist and patient capabilities are included in the
relationship and authorization design, but their full workflows are not
part of this implementation phase. Do not assume they can view clinical
records simply because they have a role.

## 2.2 Relationship overview

A recommended high-level relationship model:

``` text
Person
  └── User account (optional for a patient profile)
       ├── Doctor profile (optional)
       ├── Patient profile (optional)
       └── Staff memberships
              ├── Practice / Doctor A — Secretary
              ├── Practice / Doctor B — Secretary
              └── Practice / Doctor C — Encoder

Doctor
  └── Doctor-patient relationships
         ├── Patient 1
         ├── Patient 2
         └── Patient 3

Patient
  └── Doctor-patient relationships
         ├── Doctor A (Cardiology)
         ├── Doctor B (Oncology)
         └── Doctor C (General Practice)
```

This supports many-to-many relationships without duplicating patient
accounts or staff accounts.

## 2.3 Practice/workspace recommendation

Use a `practices` table even if the first release creates one practice
per doctor. This avoids hard-coding the assumption that a doctor is the
only possible owner of a workspace.

Suggested initial rule: - A doctor creates or is assigned a practice. -
A doctor is the owner/administrator of that practice. - Staff are
invited to a practice and assigned a role. - A staff member may belong
to several practices. - A patient may be linked to multiple doctors
through doctor-patient relationships. - Later, a practice may contain
multiple doctors without redesigning the entire database.

If the product later supports a clinic organization with multiple
branches, add an organization/branch layer rather than using a doctor's
account as the tenant boundary.

## 2.4 Access-control matrix

This is the **initial intended policy**. Implement it in backend
authorization services and test it with automated permission tests.

  ------------------------------------------------------------------------------------------
  Resource /          Doctor   Secretary       Nurse   Pharmacist     Encoder        Patient
  action                                                                      
  ------------- ------------ ----------- ----------- ------------ ----------- --------------
  Manage own             Yes          No          No           No          No             No
  practice                                                                    
  settings                                                                    

  Invite /               Yes          No          No           No          No             No
  manage                                                                      
  practice                                                                    
  staff                                                                       

  View practice         Yes,        Yes,        Yes,      Only if        Yes,    Own profile
  patient           assigned    assigned    assigned   needed for    assigned           only
  directory            scope    practice    practice       future    practice 
                                                         pharmacy             
                                                         workflow             

  Create                 Yes         Yes         Yes       Not in         Yes         Future
  patient                                                 initial               self-service
  demographic                                               scope                       flow
  draft                                                                       

  Submit                 Yes         Yes         Yes       Not in         Yes         Future
  demographic                                             initial               self-service
  changes for                                               scope                       flow
  approval                                                                    

  Approve /             Yes,          No          No           No          No             No
  deny            authorized                                                  
  demographic         doctor                                                  
  changes                                                                     

  Maintain              Yes,          No          No           No          No             No
  ICD-10          authorized                                                  
  catalogue           doctor                                                  

  View patient          Yes,          No          No           No          No             No
  medical         authorized                                                  
  history             doctor                                                  

  View clinical         Yes,          No          No           No          No             No
  records         authorized                                                  
                      doctor                                                  

  Create / edit          Yes          No          No           No          No             No
  clinical                                                                    
  records                                                                     

  View audit     Yes, within  Limited to  Limited to   No initial  Limited to    Own account
  history         authorized         own         own        scope         own activity only,
                       scope   permitted   permitted                permitted     if enabled
                                workflow    workflow                 workflow 
                              events, if  events, if               events, if 
                                 enabled     enabled                  enabled 
  ------------------------------------------------------------------------------------------

### Authorization rules that must always apply

-   A staff member's role is attached to a **specific practice
    membership**, not globally to their account.
-   A doctor can only access a patient if an active doctor-patient
    relationship exists or another explicitly authorized care
    relationship is established.
-   A staff member can only access demographic workflows for practices
    where they have an active membership.
-   A doctor may approve only changes within the doctor's authorized
    practice and patient relationship.
-   A patient account must not reveal another doctor's records or
    another practice's administrative information.
-   Every API endpoint must verify both role and resource scope.
-   Do not rely on client-provided `doctor_id`, `practice_id`, or
    `patient_id` without checking the authenticated user's permissions
    against the database.

------------------------------------------------------------------------

# 3. Recommended technical architecture

## 3.1 Frontend

**React** is the frontend framework. Recommended supporting choices:

-   React + TypeScript
-   Vite for the frontend build tool
-   React Router for page and route management
-   TanStack Query for server state, caching, and request lifecycle
-   React Hook Form for forms
-   Zod for client-side schema validation (with equivalent server-side
    validation)
-   A consistent component system such as shadcn/ui or an equivalent
    accessible component library
-   A table/grid solution suitable for patient directories and audit
    histories
-   A date/time library with explicit timezone handling

### Visual direction and brand palette

MEDICORE uses a fixed **five-color brand palette**. When designing UI,
components, charts, PDF/Excel outputs, and in-app imagery, use **only**
these colors. Do not introduce grays, semantic reds/greens/ambers, or any
other hex values outside this set.

| Name | Hex | Typical use |
| --- | --- | --- |
| Teal | `#36746E` | Secondary actions, positive emphasis, subtle fills, badges |
| Cyan | `#418FAF` | Links, informational emphasis, secondary highlights |
| Blue | `#3762E3` | Primary actions, focus states, key call-to-action controls |
| Navy | `#101729` | Shell, sidebar, navigation, headings, primary text on light surfaces |
| White | `#F9FAFC` | Page backgrounds, cards, table surfaces, light text on dark surfaces |

**Palette rules**

1. **Palette only.** All foreground, background, border, icon, chart,
   and status colors must be one of the five hex values above (or the
   same color at reduced opacity for hover, disabled, and divider
   treatment). Do not add new brand or neutral colors.
2. **Map third-party UI defaults.** If the component library (for example
   shadcn/ui) ships default grays or semantic colors, override theme
   tokens so every state maps to this palette.
3. **Status without extra hues.** Express success, warning, error, and
   neutral states with palette colors plus copy, icons, typography, and
   layout—not with colors outside the five.
4. **Accessible contrast.** Meet contrast requirements using combinations
   of navy, white, blue, cyan, and teal only (for example navy text on
   white, white text on navy or blue).
5. **Tokens in code.** Encode the palette as shared design tokens in
   Phase 0; components reference tokens, not ad hoc hex values.

Retain the existing layout direction: navy-driven structure and
navigation; teal, cyan, and blue for actions, status, and highlights;
white surfaces with restrained shadows; clear typography; dense data
tables that remain readable and responsive.

### Frontend application areas

``` text
src/
  app/                 # one folder per business module (routes)
    auth/
    users/
    practices/
    staff/
    patients/
    patient-approvals/
    doctor-patient/
    icd10/
    medical-history/
    clinical-records/
    audit/
  components/          # atoms / molecules / organisms / ui
    atoms/
    molecules/
    organisms/
    ui/
    pdf/
    excel/
    dashboards/
    providers/
  hooks/               # shared data hooks, barcode scanner, notifications SSE
  types/               # one type file per domain entity
  utilities/           # auth/session fetch helpers, permissions, formatters, constants
  lib/                 # general utils
  workers/             # bulk-parse web worker
```

Keep module route code together under `src/app/<module>/`. Place shared
UI in `components/` and shared auth, fetch, and permission helpers in
`utilities/`. Avoid placing all pages, API calls, and form logic in a
single large component.

## 3.2 Backend/API

React must not connect directly to PostgreSQL. Use a backend API between
the frontend and database.

Recommended logical architecture:

``` text
React + TypeScript
       |
       | HTTPS / JSON API
       v
Backend application
  ├── Authentication
  ├── Authorization / policy checks
  ├── User and practice services
  ├── Patient and approval services
  ├── ICD-10 service
  ├── Clinical-record service
  └── Audit service
       |
       v
PostgreSQL
```

The backend framework can be selected separately. The key requirement is
that authorization, validation, transactions, and audit creation happen
server-side.

### API design conventions

-   Use versioned routes, e.g. `/api/v1/...`.
-   Use consistent JSON response and error formats.
-   Validate every request on the server.
-   Use database transactions for multi-step operations.
-   Use pagination and filtering for patient lists and audit logs.
-   Never return more patient or clinical information than the current
    screen needs.
-   Avoid putting sensitive patient information in URLs, browser logs,
    analytics events, or error messages.

## 3.3 PostgreSQL conventions

-   Use UUID primary keys for externally referenced entities.
-   Use `timestamptz` for event timestamps.
-   Store timestamps in UTC; display in the practice's configured
    timezone.
-   Use foreign keys and appropriate unique constraints.
-   Add indexes for common filters and relationship lookups.
-   Use `jsonb` only where flexible structured data is genuinely
    required; keep core searchable fields relational.
-   Use soft-delete or archival fields for records where retention
    matters.
-   Use migrations under source control; never make undocumented
    production schema changes manually.
-   Use database transactions for approval, clinical-record, and audit
    operations.

## 3.4 Source control, branching, and environments

MEDICORE uses two long-lived branches, each mapped to an environment:

| Branch | Environment | Purpose |
| --- | --- | --- |
| `main` | **Production** | Live production releases only |
| `staging` | **Development** | Shared integration and pre-production testing |

**Branching rules**

1. **Staging first.** Every change must enter `staging` before it can
   reach production. Work happens on short-lived feature branches (or
   equivalent) that merge into `staging`, not into `main`.
2. **Promotion path only.** The only merge into `main` is **`staging` →
   `main`**. Do not merge feature branches, hotfix branches, or any
   other branch directly into `main`.
3. **No parallel production paths.** Do not cherry-pick or fast-forward
   `main` from commits that are not on `staging`. Production must
   always reflect code that was integrated and verified on `staging`.
4. **Protect branches.** Use repository settings and GitHub checks
   (`.github/workflows/protect-main.yml`, and `scripts/ci/` as added) so
   `main` accepts merges only from `staging`, and so required checks run
   on `staging` before promotion.
5. **Document in repo.** Record this workflow in `docs/ai/development-workflow.md`
   and enforce it in pull-request review.
6. **Meaningful commits.** Every commit must have a clear subject and a
   body that explains what changed and why (modules affected, notable
   behavior, docs/tests updated). Vague messages such as `update`,
   `fix`, or `wip` are not acceptable for non-trivial work. Full
   conventions live in `docs/ai/development-workflow.md`.

Emergency fixes follow the same rule: land on `staging`, verify, then
promote `staging` → `main`.

------------------------------------------------------------------------

# 4. Database design

The following is a logical starting schema, not final migration SQL.
Review it against the selected backend and detailed workflows before
production.

## 4.1 Identity and account tables

### `persons`

Represents a real individual independently of their login account.

  Column          Type           Notes
  --------------- -------------- -------------------
  id              UUID PK        Person identifier
  first_name      VARCHAR        
  middle_name     VARCHAR NULL   
  last_name       VARCHAR        
  suffix          VARCHAR NULL   
  date_of_birth   DATE NULL      
  created_at      TIMESTAMPTZ    
  updated_at      TIMESTAMPTZ    

Avoid putting every patient demographic field in this table if those
fields need a doctor approval workflow. Keep the approved patient
demographic record in a dedicated patient table/version model.

### `users`

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  id                      UUID PK                 Account identifier

  person_id               UUID FK                 Links to `persons`;
                                                  unique if one account
                                                  per person is enforced

  email                   CITEXT / VARCHAR        Unique normalized login
                                                  identifier

  password_hash           TEXT NULL               Null if using external
                                                  identity provider

  account_status          VARCHAR                 invited, active,
                                                  suspended, disabled

  email_verified_at       TIMESTAMPTZ NULL        

  last_login_at           TIMESTAMPTZ NULL        

  created_at              TIMESTAMPTZ             

  updated_at              TIMESTAMPTZ             
  -----------------------------------------------------------------------

Do not store plaintext passwords. Use a reputable authentication
library/provider and secure password hashing if passwords are managed by
the application.

### `doctor_profiles`

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  id                      UUID PK                 

  user_id                 UUID FK UNIQUE          User account

  license_number          VARCHAR                 Validate uniqueness and
                                                  format as required

  professional_title      VARCHAR NULL            

  primary_specialty_id    UUID FK NULL            Specialty reference

  profile_status          VARCHAR                 pending, verified,
                                                  suspended

  created_at              TIMESTAMPTZ             

  updated_at              TIMESTAMPTZ             
  -----------------------------------------------------------------------

Consider a separate `specialties` table and a doctor-specialty join
table if doctors can have multiple specialties.

### `patient_profiles`

  ---------------------------------------------------------------------------------
  Column                            Type                    Notes
  --------------------------------- ----------------------- -----------------------
  id                                UUID PK                 Patient identifier

  person_id                         UUID FK                 Person identity

  user_id                           UUID FK NULL            Optional patient portal
                                                            account

  patient_number                    VARCHAR                 Unique MEDICORE patient
                                                            identifier

  current_demographics_version_id   UUID FK NULL            Current approved
                                                            version

  patient_status                    VARCHAR                 active, inactive,
                                                            deceased, merged

  created_at                        TIMESTAMPTZ             

  updated_at                        TIMESTAMPTZ             
  ---------------------------------------------------------------------------------

A patient profile can exist without a login. If the patient later
registers for the portal, link the user account to the existing patient
profile through a verified account-linking flow. Do not create duplicate
patient profiles automatically just because a patient creates an
account.

## 4.2 Practice and staff membership tables

### `practices`

  Column            Type          Notes
  ----------------- ------------- ------------------
  id                UUID PK       
  name              VARCHAR       Display name
  owner_doctor_id   UUID FK       Initial owner
  timezone          VARCHAR       e.g. Asia/Manila
  status            VARCHAR       active, inactive
  created_at        TIMESTAMPTZ   
  updated_at        TIMESTAMPTZ   

### `practice_doctors`

Allows a practice to support multiple doctors as the product grows.

  Column            Type          Notes
  ----------------- ------------- ------------------------------
  id                UUID PK       
  practice_id       UUID FK       
  doctor_id         UUID FK       
  membership_role   VARCHAR       owner, doctor, administrator
  status            VARCHAR       invited, active, revoked
  created_at        TIMESTAMPTZ   

Add a unique constraint on `(practice_id, doctor_id)`.

### `practice_staff_memberships`

This table is central to the requirement that a secretary or other staff
member can work for multiple doctors.

  Column               Type               Notes
  -------------------- ------------------ ---------------------------------------
  id                   UUID PK            
  practice_id          UUID FK            Practice/workspace
  user_id              UUID FK            Staff account
  role                 VARCHAR            secretary, nurse, pharmacist, encoder
  status               VARCHAR            invited, active, suspended, revoked
  invited_by_user_id   UUID FK            Doctor/admin who invited
  accepted_at          TIMESTAMPTZ NULL   
  created_at           TIMESTAMPTZ        
  updated_at           TIMESTAMPTZ        

Add a unique constraint on `(practice_id, user_id)`. If a staff user has
different roles in different practices, this model supports that.

**Example:** A secretary working for three doctors has one `users` row
and three active membership rows, one for each practice.

### `practice_invitations`

  Column               Type               Notes
  -------------------- ------------------ ------------------------------------------
  id                   UUID PK            
  practice_id          UUID FK            
  email                CITEXT / VARCHAR   Invitee
  intended_role        VARCHAR            
  token_hash           TEXT               Store a hash, not a raw invitation token
  invited_by_user_id   UUID FK            
  expires_at           TIMESTAMPTZ        
  accepted_at          TIMESTAMPTZ NULL   
  revoked_at           TIMESTAMPTZ NULL   
  created_at           TIMESTAMPTZ        

## 4.3 Doctor-patient relationship

### `doctor_patient_relationships`

This is a many-to-many bridge. One doctor can have many patients, and
one patient can have many doctors.

  Column               Type          Notes
  -------------------- ------------- --------------------------------------
  id                   UUID PK       
  doctor_id            UUID FK       Doctor profile
  patient_id           UUID FK       Patient profile
  practice_id          UUID FK       Context in which care is provided
  relationship_type    VARCHAR       primary, consulting, referred, other
  status               VARCHAR       pending, active, ended
  start_date           DATE          
  end_date             DATE NULL     
  created_by_user_id   UUID FK       
  created_at           TIMESTAMPTZ   
  updated_at           TIMESTAMPTZ   

Suggested constraints and rules: - Prevent duplicate active
relationships for the same doctor, patient, and practice. - Do not
assume that a patient linked to Doctor A is automatically accessible to
Doctor B. - A relationship ending should not delete historical clinical
data. - A patient may have multiple active relationships with doctors in
different specialties and practices.

## 4.4 Patient demographics and approval workflow

Do not overwrite approved demographics as soon as a staff member edits a
form. Store proposed changes separately, then publish them only after
the doctor approves.

### Recommended model: current approved snapshot + change requests

#### `patient_demographics_versions`

Stores approved snapshots of patient demographics.

  --------------------------------------------------------------------------
  Column                     Type                    Notes
  -------------------------- ----------------------- -----------------------
  id                         UUID PK                 

  patient_id                 UUID FK                 

  version_number             INTEGER                 Increment per approved
                                                     version

  first_name                 VARCHAR                 

  middle_name                VARCHAR NULL            

  last_name                  VARCHAR                 

  suffix                     VARCHAR NULL            

  date_of_birth              DATE NULL               

  sex_at_birth               VARCHAR NULL            Only if required by the
                                                     clinical/business
                                                     workflow

  gender_identity            VARCHAR NULL            Only if required and
                                                     appropriately protected

  civil_status               VARCHAR NULL            

  mobile_number              VARCHAR NULL            

  email                      VARCHAR NULL            

  address_line_1             VARCHAR NULL            

  address_line_2             VARCHAR NULL            

  barangay                   VARCHAR NULL            

  city_municipality          VARCHAR NULL            

  province                   VARCHAR NULL            

  postal_code                VARCHAR NULL            

  country_code               CHAR(2)                 

  emergency_contact_name     VARCHAR NULL            

  emergency_contact_number   VARCHAR NULL            

  approved_by_user_id        UUID FK                 Doctor approver

  approved_at                TIMESTAMPTZ             

  created_at                 TIMESTAMPTZ             
  --------------------------------------------------------------------------

Only approved versions become the current patient demographics. Keep the
version that was active at the time of historical events.

#### `patient_demographic_change_requests`

  -----------------------------------------------------------------------------
  Column                        Type                    Notes
  ----------------------------- ----------------------- -----------------------
  id                            UUID PK                 

  patient_id                    UUID FK                 

  practice_id                   UUID FK                 

  submitted_by_user_id          UUID FK                 User who prepared the
                                                        change

  assigned_approver_doctor_id   UUID FK                 Doctor expected to
                                                        review

  status                        VARCHAR                 draft, for_approval,
                                                        approved, denied,
                                                        cancelled

  proposed_values               JSONB                   Proposed full snapshot
                                                        or validated patch

  change_summary                TEXT                    Human-readable
                                                        reason/summary

  submitted_at                  TIMESTAMPTZ NULL        

  reviewed_by_user_id           UUID FK NULL            Doctor

  reviewed_at                   TIMESTAMPTZ NULL        

  decision_reason               TEXT NULL               Required for denial;
                                                        recommended for
                                                        approval

  resulting_version_id          UUID FK NULL            New approved version

  created_at                    TIMESTAMPTZ             

  updated_at                    TIMESTAMPTZ             
  -----------------------------------------------------------------------------

For each request, retain a field-level change list. This can be stored
in a child table for better reporting:

#### `patient_demographic_change_items`

  Column              Type          Notes
  ------------------- ------------- --------------------
  id                  UUID PK       
  change_request_id   UUID FK       
  field_name          VARCHAR       e.g. mobile_number
  old_value           JSONB NULL    
  new_value           JSONB NULL    
  created_at          TIMESTAMPTZ   

Use an explicit allowlist of editable fields. Never accept arbitrary
column names from the frontend.

### Approval state machine

``` text
DRAFT
  |
  | Submit
  v
FOR_APPROVAL
  |                    |
  | Doctor approves    | Doctor denies
  v                    v
APPROVED              DENIED
```

Additional transitions: - `DRAFT -> CANCELLED` by the creator or
authorized doctor. - `FOR_APPROVAL -> DRAFT` only if the request is
returned for correction in a future enhancement. If implemented, record
the return reason and history. - A denied request is immutable; create a
new request for another attempt. - An approved request is immutable;
later changes require a new request.

### Approval behavior

1.  Doctor, nurse, or secretary opens a patient profile within an
    authorized practice.
2.  User selects **Edit demographics**.
3.  Form is prefilled with the current approved version.
4.  User edits permitted fields and saves as `DRAFT`.
5.  User reviews a before/after comparison.
6.  User submits the request; status changes to `FOR_APPROVAL`.
7.  The assigned doctor sees it in an approval inbox.
8.  Doctor reviews every changed field and may approve or deny with a
    reason.
9.  On approval, the backend starts a database transaction:
    -   Lock the relevant patient/request rows.
    -   Confirm the request is still awaiting approval.
    -   Confirm the approver has authority.
    -   Create a new approved demographics version.
    -   Update `patient_profiles.current_demographics_version_id`.
    -   Mark the request approved and attach the resulting version.
    -   Write audit events.
    -   Commit the transaction.
10. On denial, record the reviewer, timestamp, reason, and audit event.
    Do not alter the current approved demographics.

**Concurrency rule:** If two demographic requests are created from the
same current version, the doctor should be warned if the base version is
stale. Require the user to reconcile changes before approval rather than
silently overwriting newer approved data.

### Who can approve?

For the first release, the assigned doctor is the approver. The system
must verify that the doctor is authorized for the patient and practice.
A staff member cannot approve their own request.

If a patient is linked to multiple doctors, define the approver per
practice/request. Do not let an unrelated doctor approve the request
merely because they also treat the patient.

## 4.5 ICD-10 catalogue and change history

### `icd10_codes`

  Column               Type               Notes
  -------------------- ------------------ ----------------------------------------
  id                   UUID PK            Internal identifier
  code                 VARCHAR            ICD-10 code
  description          TEXT               Display description
  category_code        VARCHAR NULL       Optional hierarchy
  parent_id            UUID FK NULL       Parent code, if using a hierarchy
  source               VARCHAR            Official source / local custom
  source_version       VARCHAR NULL       Catalogue release/version
  status               VARCHAR            active, inactive, retired
  is_custom            BOOLEAN            System catalogue vs locally added code
  created_by_user_id   UUID FK NULL       
  updated_by_user_id   UUID FK NULL       
  created_at           TIMESTAMPTZ        
  updated_at           TIMESTAMPTZ        
  deleted_at           TIMESTAMPTZ NULL   Prefer retirement over deletion

Add a unique constraint appropriate to the source/version, such as
`(source, source_version, code)`. Decide whether local custom codes
share the same namespace or use a separate code type.

### `icd10_change_logs`

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  id                      UUID PK                 

  icd10_code_id           UUID FK                 

  action                  VARCHAR                 created, updated,
                                                  deactivated,
                                                  reactivated, retired

  old_values              JSONB NULL              Before snapshot

  new_values              JSONB NULL              After snapshot

  changed_by_user_id      UUID FK                 

  changed_at              TIMESTAMPTZ             

  reason                  TEXT NULL               Why the change was made

  request_id              UUID NULL               Optional
                                                  correlation/request ID
  -----------------------------------------------------------------------

### ICD-10 behavior and controls

-   Authorized doctors can add, edit, deactivate, and reactivate locally
    managed entries.
-   A doctor should not be able to silently rewrite an official
    catalogue entry that came from a published source.
-   Prefer importing and versioning official ICD-10 catalogue releases.
    Keep source and version metadata.
-   If local customization is needed, store it as a local/custom entry
    or override with clear provenance.
-   Do not physically delete a code already referenced by a clinical
    record. Retire/deactivate it instead.
-   Clinical records should preserve the code and description snapshot
    used at the time of diagnosis, even if the catalogue description
    changes later.
-   Record the actor, timestamp, action, old values, new values, and
    reason for each change.
-   Consider a review/approval step for ICD-10 catalogue changes before
    production use, even if the first release allows authorized doctors
    to maintain them directly.

### `clinical_diagnoses`

This table is used later when diagnoses are attached to a clinical
encounter.

  Column                 Type           Notes
  ---------------------- -------------- -------------------------------------------
  id                     UUID PK        
  clinical_record_id     UUID FK        
  icd10_code_id          UUID FK NULL   Link to catalogue where possible
  code_snapshot          VARCHAR        Code at time of use
  description_snapshot   TEXT           Description at time of use
  diagnosis_type         VARCHAR        primary, secondary, differential, history
  notes                  TEXT NULL      
  created_by_user_id     UUID FK        
  created_at             TIMESTAMPTZ    

## 4.6 Patient medical history and clinical records

The initial requirement is **doctor-only access** for medical history
and clinical records. Enforce this in API policy checks and database
access patterns. Do not merely hide these menu items from staff.

### `patient_medical_histories`

This represents longitudinal medical history for a patient, subject to
an authorized doctor-patient relationship.

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  id                      UUID PK                 

  patient_id              UUID FK                 

  practice_id             UUID FK                 

  doctor_id               UUID FK                 Responsible doctor

  history_type            VARCHAR                 medical, surgical,
                                                  family, social,
                                                  allergy, medication,
                                                  other

  content                 JSONB / TEXT            Use structured subtypes
                                                  where practical

  status                  VARCHAR                 active,
                                                  entered_in_error,
                                                  archived

  recorded_by_user_id     UUID FK                 Doctor

  recorded_at             TIMESTAMPTZ             

  updated_at              TIMESTAMPTZ             
  -----------------------------------------------------------------------

For structured information such as allergies and medications, dedicated
tables may be preferable to a single JSON document. The initial
implementation should avoid an unstructured free-text-only medical
history.

Potential future tables: - `patient_allergies` - `patient_medications` -
`patient_conditions` - `patient_surgical_histories` -
`patient_family_histories` - `patient_social_histories`

### `clinical_records`

A clinical record should generally represent a consultation/encounter
rather than a single editable blob.

  Column                       Type               Notes
  ---------------------------- ------------------ -------------------------------------------
  id                           UUID PK            
  patient_id                   UUID FK            
  practice_id                  UUID FK            
  doctor_id                    UUID FK            Author/responsible doctor
  encounter_date               TIMESTAMPTZ        
  record_type                  VARCHAR            consultation, follow_up, procedure, other
  chief_complaint              TEXT NULL          
  history_of_present_illness   TEXT NULL          
  physical_examination         TEXT NULL          
  assessment                   TEXT NULL          
  plan                         TEXT NULL          
  status                       VARCHAR            draft, signed, amended, entered_in_error
  signed_by_user_id            UUID FK NULL       
  signed_at                    TIMESTAMPTZ NULL   
  created_by_user_id           UUID FK            
  created_at                   TIMESTAMPTZ        
  updated_at                   TIMESTAMPTZ        

### Clinical record lifecycle

``` text
DRAFT -> SIGNED -> AMENDED (through a new amendment)
                   |
                   └── Original signed content remains preserved
```

Recommended rules: - A doctor may create and edit their own draft
records within an authorized relationship. - A signed record should not
be silently overwritten. - Corrections after signing should create an
amendment with reason, author, and timestamp. - Preserve the original
signed version and the amendment history. - Do not allow staff roles to
read clinical records in this release. - A record should retain its
doctor, practice, patient, and encounter context. - If a doctor-patient
relationship ends, historical records remain retained according to the
applicable retention policy, but access must be reviewed and restricted
appropriately.

### `clinical_record_versions`

  Column               Type          Notes
  -------------------- ------------- ------------------------------------------
  id                   UUID PK       
  clinical_record_id   UUID FK       
  version_number       INTEGER       
  record_snapshot      JSONB         Immutable snapshot of the record content
  version_type         VARCHAR       initial, amendment
  amendment_reason     TEXT NULL     
  changed_by_user_id   UUID FK       
  changed_at           TIMESTAMPTZ   

A production implementation should define exactly when snapshots are
created and what constitutes a signed/amended version.

## 4.7 Audit logging

Audit logging must be a shared platform capability, not a feature
implemented separately and inconsistently by each module.

### `audit_logs`

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  id                      UUID PK                 

  actor_user_id           UUID FK NULL            Null only for defined
                                                  system actions

  practice_id             UUID FK NULL            Scope/context

  patient_id              UUID FK NULL            Related patient, if
                                                  applicable

  entity_type             VARCHAR                 patient,
                                                  demographic_request,
                                                  icd10_code,
                                                  clinical_record, etc.

  entity_id               UUID                    Identifier of affected
                                                  entity

  action                  VARCHAR                 created, viewed,
                                                  updated, submitted,
                                                  approved, denied,
                                                  signed, amended

  old_values              JSONB NULL              Before values; redact
                                                  fields that should not
                                                  be copied

  new_values              JSONB NULL              After values; redact
                                                  fields that should not
                                                  be copied

  reason                  TEXT NULL               User-provided reason

  request_id              UUID NULL               Correlates events from
                                                  one API request

  ip_address              INET NULL               Restrict access and
                                                  retention

  user_agent              TEXT NULL               Consider privacy and
                                                  retention

  occurred_at             TIMESTAMPTZ             Server-generated
                                                  timestamp
  -----------------------------------------------------------------------

### Audit requirements by module

  -----------------------------------------------------------------------
  Module                              Events to audit
  ----------------------------------- -----------------------------------
  User/account                        Account creation, invitation,
                                      activation, suspension,
                                      role/membership changes,
                                      login/security events

  Staff membership                    Invite, accept, role change,
                                      revoke, suspend

  Doctor-patient relationship         Create, activate, end, restore if
                                      supported

  ICD-10                              Add, edit, deactivate, reactivate,
                                      retire; before/after values and
                                      reason

  Patient demographics                Draft created/edited, submitted,
                                      approved, denied, cancelled; who,
                                      when, fields changed, old/new
                                      values

  Medical history                     Create, update, archive,
                                      entered-in-error; actor and
                                      timestamp

  Clinical records                    Create, edit draft, sign, amend,
                                      mark entered-in-error; preserve
                                      versions

  Sensitive access                    Access to medical history and
                                      clinical records should be logged
                                      according to the organization's
                                      audit policy
  -----------------------------------------------------------------------

### Audit implementation rules

-   Generate audit events server-side.
-   Do not allow ordinary application users to update or delete audit
    rows.
-   Prefer append-only permissions and a separate database role for
    audit writes.
-   Do not log passwords, access tokens, session cookies, or unnecessary
    sensitive data.
-   Decide which fields should be redacted or represented as
    hashes/references rather than copied into logs.
-   Protect audit logs from unauthorized viewing.
-   Define retention, export, and review policies.
-   Audit logging must be included in the same transaction as the
    business change wherever possible. If the audit event cannot be
    written, the sensitive business change should fail rather than
    commit without its required audit event.

------------------------------------------------------------------------

# 5. Frontend UI/UX plan by module

## 5.1 Global application shell

### Main layout

-   Left sidebar: MEDICORE logo, active practice/workspace selector,
    role-aware navigation.
-   Top bar: global search (only across resources the current user can
    access), notifications, help, account menu.
-   Main content: page title, breadcrumbs, primary action, filters, page
    content.
-   Responsive behavior: collapsible sidebar on tablet/mobile; tables
    should have sensible horizontal scrolling or compact layouts.

### Practice context selector

For staff working for multiple doctors, provide a visible practice
switcher in the sidebar or top bar.

When the user changes practice: - Update the active practice context. -
Refetch practice-scoped data. - Clear data cached from the previous
practice where appropriate. - Re-check permissions on the backend. -
Show the active doctor/practice clearly to prevent data entry into the
wrong workspace.

### Role-aware navigation

Only show navigation items that the current role can use, but still
enforce permissions on the backend.

Initial navigation examples: - Doctor: Dashboard, Patients, Appointments
(future), Medical Records, ICD-10, Approvals, Staff, Audit Logs,
Settings. - Secretary: Dashboard, Patients, Appointments (future),
Demographic Requests, limited activity. - Nurse: Dashboard, Patients,
Demographic Requests. - Encoder: Patients, Demographic Drafts,
Demographic Requests. - Pharmacist: reserved for future pharmacy
workflows. - Patient: reserved for a future patient portal.

## 5.2 User and practice management screens

### Doctor onboarding

1.  Create account.
2.  Verify email.
3.  Enter professional details and license information.
4.  Create practice/workspace.
5.  Review and accept terms and privacy notices.
6.  Land on the doctor dashboard.

### Staff invitation flow

1.  Doctor opens **Staff Management**.
2.  Selects **Invite staff**.
3.  Enters email and role.
4.  Sends invitation.
5.  Invitee accepts and signs in or creates an account.
6.  Membership becomes active.
7.  Doctor can change the role or revoke access later.

### Staff management page

Display: - Staff name and email - Assigned role - Membership status -
Date invited / joined - Last activity (if available and appropriate) -
Actions: change role, resend invite, suspend, revoke

A staff user who works for multiple doctors should see only practices to
which they have active memberships.

## 5.3 Patient directory and patient registration

### Patient directory

Include: - Search by patient number, name, mobile number, or other
permitted identifiers. - Filters for status and recently added. -
Patient number, name, age/date of birth, contact details, relationship
status. - Clear indication of the active practice context. - Add patient
button. - Pagination and empty/loading/error states.

Avoid showing sensitive medical details in directory rows.

### Registration form

Suggested sections: 1. Personal information 2. Contact information 3.
Address 4. Emergency contact 5. Optional administrative information 6.
Review and save

UX requirements: - Use clear field labels and validation messages. -
Avoid collecting unnecessary sensitive information. - Warn about
possible duplicate patients before creating a new profile. - Do not
automatically merge records based only on similar names or birth
dates. - Display the creator and creation date in the patient profile. -
A newly created patient should be linked to the relevant doctor/practice
through a doctor-patient relationship.

### Patient profile page

Suggested tabs: - Overview / demographics - Demographic change
requests - Medical history (doctor only) - Clinical records (doctor
only) - Audit/activity (permission-scoped)

Staff users should see only the tabs and fields allowed by their role.
In this initial scope, staff must not see medical history or clinical
records.

## 5.4 Demographic edit and approval UI

### Editor experience

-   Show current approved demographics as read-only reference.
-   Provide an **Edit demographics** action to authorized roles.
-   Open a form with current values prefilled.
-   Save as draft.
-   Show a field-by-field comparison before submission.
-   Require a reason or change note for significant changes where
    configured.
-   Display status and submission history.

### Staff approval inbox (doctor view)

A dedicated **Approvals** page should include: - Patient name and
patient number - Requesting user - Request date - Number of fields
changed - Current status - Assigned doctor - Actions: review

### Review screen

Show: - Current approved value - Proposed value - Highlighted changed
fields - Requester and timestamp - Reason/summary - Approve and Deny
actions

For denial: - Require a reason. - Confirm the decision. - Show the final
status to the requester.

For approval: - Confirm the exact changes. - Create a new approved
demographic version. - Show a success message and updated version
history.

## 5.5 ICD-10 management UI

### ICD-10 search / catalogue page

Include: - Search by code or description. - Filter by active/inactive
and source. - Show code, description, source/version, status, last
updated. - Clearly distinguish official catalogue entries from locally
created/custom entries. - Add custom code action (if permitted). -
Edit/deactivate/reactivate actions for authorized doctors.

### ICD-10 detail and history

Show: - Current code and description - Source and version - Status -
Created/updated by and timestamps - Change history timeline -
Before/after values - Reason for each change

For official catalogue updates, prefer an import/version workflow rather
than manual editing of source data.

## 5.6 Medical history UI (doctor only)

Provide a patient medical history page with clearly separated
sections: - Allergies - Current medications - Past medical conditions -
Surgical history - Family history - Social history - Other relevant
history

UX requirements: - Display who recorded each item and when. - Show last
updated date. - Allow authorized doctors to add or update history. -
Preserve history and audit changes. - Use structured fields for
repeatable information such as allergies and medications. - Clearly
distinguish patient-reported information from clinician-entered
information where the workflow captures that distinction.

## 5.7 Clinical records UI (doctor only)

### Clinical record list

Show: - Encounter date - Doctor - Practice - Record type - Status
(draft, signed, amended) - Last updated - Search and filters

### Clinical record editor

Initial sections: 1. Encounter details 2. Chief complaint 3. History of
present illness 4. Physical examination 5. Assessment 6. Diagnosis
(ICD-10 selection) 7. Plan 8. Save draft / Sign record

### Signed record view

-   Display the signed record as read-only.
-   Show signing doctor and timestamp.
-   Provide an amendment action rather than direct editing.
-   Display amendment history and original content.
-   Require a reason for an amendment.

Clinical documentation should be designed with clinician review and
usability in mind. Do not silently auto-sign or auto-submit clinical
content.

------------------------------------------------------------------------

# 6. Phased implementation roadmap

Build shared foundations first, then deliver modules in dependency
order. Each phase should include backend APIs, React screens, PostgreSQL
migrations, authorization tests, audit events, and documentation.

## Phase 0 --- Project foundation and architecture

**Goal:** Establish a secure, maintainable base before implementing
clinical workflows.

### Frontend

-   Set up React + TypeScript + Vite.
-   Establish MEDICORE design tokens: the five-color brand palette (teal
    `#36746E`, cyan `#418FAF`, blue `#3762E3`, navy `#101729`, white
    `#F9FAFC`) with no colors outside that set, plus typography,
    spacing, radii, and shadows derived from those tokens only.
-   Build application shell, sidebar, top bar, page layout, form
    controls, tables, modal, toast, confirmation dialog, loading and
    empty states.
-   Set up route guards and role-aware navigation.
-   Set up API client, query/cache layer, form validation, and error
    handling.

### Backend / database

-   Select backend framework and API conventions.
-   Set up PostgreSQL environments and migrations.
-   Establish UUID, timestamp, foreign-key, and indexing conventions.
-   Set up authentication integration.
-   Establish server-side authorization/policy layer.
-   Establish audit logging infrastructure.
-   Configure secrets, environment variables, backups, and deployment
    pipeline (`staging` = development, `main` = production; see §3.4).
-   Enforce branching: all work merges to `staging` first; only
    `staging` → `main` for production promotion; block direct merges to
    `main` from other branches.

### Acceptance criteria

-   A user can sign in and sign out securely.
-   Protected routes require authentication.
-   API endpoints reject unauthenticated requests.
-   Shared UI components are available to all feature modules.
-   Database migrations can be applied to a clean environment and rolled
    back where safe.
-   Audit infrastructure is available before sensitive modules are
    developed.

## Phase 1 --- User accounts, doctor profiles, practices, and staff memberships

**Goal:** Implement the identity and workspace model.

### Database

-   `persons`
-   `users`
-   `doctor_profiles`
-   `patient_profiles` (basic identity link only)
-   `practices`
-   `practice_doctors`
-   `practice_staff_memberships`
-   `practice_invitations`

### Frontend

-   Registration and login
-   Email verification / account activation
-   Doctor onboarding
-   Practice creation and settings
-   Staff management page
-   Invite staff modal
-   Invitation acceptance flow
-   Practice switcher
-   User profile and account settings

### Backend

-   Authentication and session management
-   Doctor profile APIs
-   Practice CRUD with scoped access
-   Staff invitation and membership APIs
-   Role change, suspension, and revocation
-   Permission checks for every practice-scoped route

### Acceptance criteria

-   One doctor can create a practice and invite multiple staff members.
-   A secretary can accept invitations from multiple doctors/practices
    using one account.
-   The secretary can switch between authorized practices.
-   Revoking a membership removes access to that practice.
-   A user cannot access a practice merely by changing an ID in the URL
    or API request.
-   Membership and role changes are audited.

## Phase 2 --- Patient registration, patient directory, and doctor-patient relationships

**Goal:** Create patient identities and support many-to-many doctor
relationships.

### Database

-   Complete `patient_profiles`
-   `patient_demographics_versions`
-   `doctor_patient_relationships`
-   Patient number generation / uniqueness rules
-   Duplicate-detection support (not automatic merging)

### Frontend

-   Patient directory
-   Patient registration
-   Patient profile overview
-   Add/link patient to doctor/practice
-   Patient search and filters
-   Duplicate warning and review experience

### Backend

-   Patient create/read APIs
-   Patient number generation
-   Relationship create/end APIs
-   Duplicate candidate search
-   Practice-scoped patient directory APIs

### Acceptance criteria

-   Doctor A can have multiple patients.
-   One patient can be linked to Doctor A and Doctor B independently.
-   A doctor cannot view another doctor's patient list without an
    authorized relationship or practice membership.
-   A patient can exist without a portal login.
-   Creating a portal account later can link to the existing patient
    identity through verification.
-   Duplicate warnings do not automatically merge patient profiles.

## Phase 3 --- Patient demographic editing and doctor approval workflow

**Goal:** Allow doctor, nurse, secretary, and encoder roles to propose
demographic changes while the doctor controls approval.

### Database

-   `patient_demographics_versions`
-   `patient_demographic_change_requests`
-   `patient_demographic_change_items`
-   Required audit event definitions

### Frontend

-   Edit demographics form
-   Save draft
-   Before/after comparison
-   Submit for approval
-   Request status and history
-   Doctor approval inbox
-   Approval review screen
-   Approve/deny confirmation
-   Denial reason form

### Backend

-   Create/update draft request
-   Validate editable fields by role
-   Submit request
-   List pending approvals for authorized doctor
-   Approve request transactionally
-   Deny request with reason
-   Prevent self-approval by staff
-   Detect stale base versions / concurrent changes
-   Write audit events in the same transaction

### Acceptance criteria

-   Doctor, nurse, secretary, and encoder can create demographic change
    requests within their authorized practice.
-   Staff cannot change the currently approved demographics directly.
-   Only an authorized doctor can approve or deny.
-   The workflow follows `DRAFT -> FOR_APPROVAL -> APPROVED / DENIED`.
-   Denied and approved requests retain their history.
-   Every changed field shows its old and new values.
-   The approved snapshot changes only after approval.
-   Requester, approver, decision, reason, and timestamps are recorded.
-   A staff user cannot approve their own request.

## Phase 4 --- ICD-10 catalogue and maintenance

**Goal:** Provide reliable diagnosis-code search and controlled
catalogue maintenance.

### Database

-   `icd10_codes`
-   `icd10_change_logs`
-   Catalogue source/version metadata
-   Optional import batch tables
-   `clinical_diagnoses` foundation

### Frontend

-   ICD-10 search page
-   Code detail page
-   Add custom code form
-   Edit/deactivate/reactivate controls
-   Change history timeline
-   Source/version labels
-   Confirmation and reason dialogs

### Backend

-   Search by code and description
-   Add and update locally managed entries
-   Deactivate/reactivate/retire codes
-   Enforce doctor-only maintenance permissions
-   Preserve references to retired codes
-   Capture before/after audit information
-   Plan official catalogue import/versioning

### Acceptance criteria

-   Authorized doctors can add, edit, and deactivate permitted ICD-10
    entries.
-   Unauthorized roles cannot modify the catalogue.
-   Each change records actor, timestamp, action, old/new values, and
    reason.
-   A code already used in a clinical record is not physically deleted.
-   Official source entries and local custom entries are
    distinguishable.
-   Historical diagnosis snapshots remain understandable after catalogue
    updates.

## Phase 5 --- Patient medical history (doctor only)

**Goal:** Implement longitudinal patient history with strict doctor-only
access.

### Database

-   `patient_medical_histories`
-   Add structured history tables as required (allergies, medications,
    conditions, surgical/family/social history)
-   Audit event definitions for history access and changes

### Frontend

-   Medical history tab visible only to doctors
-   History overview
-   Structured history sections
-   Add/edit/archive forms
-   Source and last-updated metadata
-   History change timeline

### Backend

-   Doctor-only history APIs
-   Verify active doctor-patient relationship and practice scope
-   Validate structured history data
-   Audit create/update/archive and sensitive access
-   Preserve prior values/version history as required

### Acceptance criteria

-   Only an authorized doctor can read or modify medical history.
-   Secretary, nurse, pharmacist, encoder, and patient accounts receive
    no access in this initial release.
-   Every history change records who changed it and when.
-   Archived or corrected history remains traceable.
-   A doctor cannot access a patient's history simply by guessing a
    patient UUID.

## Phase 6 --- Clinical records and encounter documentation (doctor only)

**Goal:** Implement doctor-authored clinical encounters with diagnosis
coding and immutable signed history.

### Database

-   `clinical_records`
-   `clinical_record_versions`
-   `clinical_diagnoses`
-   Optional encounter-specific vitals and attachments tables, after
    requirements are defined

### Frontend

-   Clinical record list
-   New consultation / encounter form
-   Draft editor
-   ICD-10 diagnosis selector
-   Signed record view
-   Amendment workflow
-   Record version history

### Backend

-   Create/update draft records
-   Sign record
-   Amend signed record
-   Validate doctor-patient relationship
-   Snapshot diagnosis code/description
-   Enforce doctor-only read/write
-   Audit create/edit/sign/amend actions

### Acceptance criteria

-   Only an authorized doctor can access clinical records in this
    release.
-   Doctors can save drafts and sign records.
-   Signed content cannot be silently overwritten.
-   Corrections create amendments with reason, author, and timestamp.
-   Diagnosis references retain code/description snapshots.
-   Clinical record access and modifications are auditable.

## Phase 7 --- Security hardening, validation, and pilot readiness

**Goal:** Validate the complete workflow before onboarding real clinics
and patient information.

### Work items

-   Role/permission matrix test suite
-   Cross-practice and cross-doctor isolation tests
-   Authentication/session security review
-   Input validation and output encoding review
-   SQL injection and authorization testing
-   Audit-log integrity tests
-   Backup and restore drills
-   Error monitoring and alerting
-   Performance testing for patient search and record lists
-   Accessibility review
-   User acceptance testing with doctors and clinic staff
-   Privacy impact assessment and legal/compliance review
-   Data retention and incident-response procedures
-   Production deployment checklist

### Acceptance criteria

-   No role can access another practice's data without authorization.
-   Clinical records and medical history are inaccessible to staff and
    patient accounts in this release.
-   Approval and audit workflows pass end-to-end tests.
-   Backups can be restored and verified.
-   Security and privacy issues found during testing are resolved or
    formally risk-accepted before launch.

------------------------------------------------------------------------

# 7. Suggested API endpoint map

The exact route names can be adjusted to the backend framework. All
routes below require authentication unless explicitly designated public,
and all resource access must be authorized server-side.

  ------------------------------------------------------------------------------------------------------------
  Module            Method            Endpoint                                             Purpose
  ----------------- ----------------- ---------------------------------------------------- -------------------
  Auth              POST              `/api/v1/auth/login`                                 Sign in

  Auth              POST              `/api/v1/auth/logout`                                Sign out

  Auth              GET               `/api/v1/auth/me`                                    Current account and
                                                                                           memberships

  Practices         GET               `/api/v1/practices`                                  List accessible
                                                                                           practices

  Practices         POST              `/api/v1/practices`                                  Create practice

  Staff             POST              `/api/v1/practices/:practiceId/invitations`          Invite staff

  Staff             GET               `/api/v1/practices/:practiceId/staff`                List staff

  Staff             PATCH             `/api/v1/staff-memberships/:id`                      Change role/status

  Patients          GET               `/api/v1/practices/:practiceId/patients`             Patient directory

  Patients          POST              `/api/v1/practices/:practiceId/patients`             Register patient

  Patients          GET               `/api/v1/patients/:patientId`                        Patient overview

  Relationships     POST              `/api/v1/doctor-patient-relationships`               Link doctor and
                                                                                           patient

  Demographics      POST              `/api/v1/patients/:patientId/demographic-requests`   Create draft

  Demographics      PATCH             `/api/v1/demographic-requests/:id`                   Update draft

  Demographics      POST              `/api/v1/demographic-requests/:id/submit`            Submit for approval

  Approvals         GET               `/api/v1/approvals/demographics`                     Doctor approval
                                                                                           inbox

  Approvals         POST              `/api/v1/demographic-requests/:id/approve`           Approve

  Approvals         POST              `/api/v1/demographic-requests/:id/deny`              Deny

  ICD-10            GET               `/api/v1/icd10`                                      Search catalogue

  ICD-10            POST              `/api/v1/icd10`                                      Add permitted code

  ICD-10            PATCH             `/api/v1/icd10/:id`                                  Edit/deactivate
                                                                                           permitted code

  ICD-10            GET               `/api/v1/icd10/:id/history`                          View change history

  Medical history   GET               `/api/v1/patients/:patientId/medical-history`        Doctor-only read

  Medical history   POST              `/api/v1/patients/:patientId/medical-history`        Doctor-only create

  Medical history   PATCH             `/api/v1/medical-history/:id`                        Doctor-only update

  Clinical records  GET               `/api/v1/patients/:patientId/clinical-records`       Doctor-only list

  Clinical records  POST              `/api/v1/patients/:patientId/clinical-records`       Create draft

  Clinical records  PATCH             `/api/v1/clinical-records/:id`                       Update draft

  Clinical records  POST              `/api/v1/clinical-records/:id/sign`                  Sign record

  Clinical records  POST              `/api/v1/clinical-records/:id/amendments`            Create amendment

  Audit             GET               `/api/v1/audit-logs`                                 Permission-scoped
                                                                                           audit search
  ------------------------------------------------------------------------------------------------------------

Do not expose a generic endpoint that lets the frontend update arbitrary
database fields. Use explicit request DTOs and allowlisted operations.

------------------------------------------------------------------------

# 8. Key business rules and edge cases to resolve

These questions should be answered during implementation planning,
before the affected module is finalized.

## User and relationship rules

-   Can a doctor belong to more than one practice?
-   Can a practice have multiple doctors in the first release, or should
    the UI initially present one owner doctor while the schema supports
    multiple?
-   Can a staff member hold more than one role in the same practice, or
    exactly one role per practice?
-   Can staff be assigned to only selected patients within a practice,
    or do they see the whole practice directory?
-   Who can create a doctor-patient relationship: doctor only, or
    authorized secretary as well?
-   What process verifies that two patient profiles are the same person?

## Demographic approval rules

-   Does every demographic field require approval, or can low-risk
    fields such as a contact number be updated through a lighter
    process?
-   Can the doctor edit and approve their own demographic request?
-   If a patient is linked to multiple doctors, which doctor approves a
    change made in a specific practice?
-   Should requests expire or be cancelled when a staff membership is
    revoked?
-   Should the system notify the doctor and requester when a request is
    submitted or decided?

**Recommended initial behavior:** All changes use the same approval
workflow. The doctor who is responsible for the practice/patient
relationship approves the request. Staff cannot approve their own
submissions.

## ICD-10 rules

-   Which ICD-10 release or national adaptation will be used?
-   Will the system use only official codes, or allow local custom
    codes?
-   Can all authorized doctors edit shared local codes, or should custom
    codes be private to a practice?
-   Should changes to a shared catalogue require review by a designated
    administrator?

**Recommended initial behavior:** Keep official source data versioned
and immutable; allow doctors to manage clearly labelled local custom
entries. Retire codes instead of deleting them.

## Clinical record rules

-   Are clinical records visible only to the authoring doctor, or to
    every doctor with an active relationship to that patient?
-   Can a doctor see another doctor's clinical records if the patient
    has multiple doctors?
-   What is the process for transferring records when a doctor leaves a
    practice?
-   Which record types and structured clinical fields are required in
    the first clinical-record release?
-   What is the retention and amendment policy?

**Recommended initial behavior:** A doctor can access records created
within their authorized practice/relationship scope. Do not grant access
to another doctor's records merely because both doctors are linked to
the same patient. Cross-doctor sharing should be a separately designed,
consent-aware feature.

------------------------------------------------------------------------

# 9. Security, privacy, and compliance considerations

MEDICORE will handle sensitive personal and health information. Security
and privacy must be part of the architecture from Phase 0, not a final
feature.

Minimum considerations: - Follow the Philippine Data Privacy Act and
applicable National Privacy Commission requirements; obtain qualified
legal/privacy review for the actual operating model. - Define whether
MEDICORE, the doctor, the clinic, or another party acts as personal
information controller and/or processor in each relationship. - Document
lawful basis, privacy notices, consent where appropriate, data-subject
request handling, retention, and deletion/archival policies. - Use TLS
for data in transit and encryption at rest for database, backups, and
file storage. - Apply least-privilege access and practice-level
isolation. - Use secure session handling, MFA for doctors and privileged
users, rate limiting, and account recovery safeguards. - Record access
to sensitive records according to a defined audit policy. - Keep secrets
out of source control and frontend bundles. - Use private object storage
for uploaded documents; do not use public file URLs for patient
documents. - Implement secure backup, restoration, and disaster recovery
procedures. - Establish incident response and breach notification
procedures. - Conduct security testing and privacy impact assessment
before production use.

**Important:** This plan is a technical starting point, not legal advice
or a compliance certification. Confirm the specific requirements with
qualified Philippine privacy and healthcare compliance professionals
before processing real patient data.

------------------------------------------------------------------------

# 10. Testing strategy

Testing should be built alongside each phase.

## Unit tests

-   Permission policy functions
-   Demographic validation
-   Approval state transitions
-   ICD-10 status and source rules
-   Clinical record lifecycle rules

## Integration tests

-   Practice membership and staff access
-   Doctor-patient relationship checks
-   Demographic approval transaction
-   ICD-10 update and audit transaction
-   Clinical record signing and amendment
-   Audit event creation

## End-to-end tests

1.  Doctor creates a practice.
2.  Doctor invites a secretary.
3.  Secretary accepts and signs in.
4.  Doctor registers a patient and links the patient to the practice.
5.  Secretary edits demographics and saves a draft.
6.  Secretary submits the request.
7.  Doctor reviews and approves it.
8.  System publishes a new demographic version and records the audit
    history.
9.  Doctor adds or updates a local ICD-10 entry and views its change
    history.
10. Doctor creates medical history and a clinical record.
11. Secretary attempts to open medical history and clinical records and
    is denied by the backend.
12. A secretary assigned to Practice A attempts to access Practice B and
    is denied.

## Essential negative tests

-   User changes a `practice_id` in a request.
-   User guesses another patient's UUID.
-   Staff calls a doctor-only endpoint directly.
-   A revoked staff member reuses an old session.
-   A staff member attempts to approve their own request.
-   A second approval is submitted for an already decided request.
-   An ICD-10 code referenced by a clinical record is retired.
-   A signed clinical record is edited without an amendment.

------------------------------------------------------------------------

# 11. Recommended delivery order and initial MVP boundary

The recommended order is:

1.  Project foundation and authorization
2.  User accounts, doctor profiles, practices, and staff memberships
3.  Patient registration and doctor-patient relationships
4.  Demographic approval workflow
5.  ICD-10 catalogue and change history
6.  Doctor-only medical history
7.  Doctor-only clinical records
8.  Security hardening and pilot readiness

### Initial MVP definition

The first useful pilot should include: - Doctor account and practice
setup - Staff invitations and multi-practice memberships - Patient
registration and directory - Many-to-many doctor-patient relationships -
Demographic draft / submit / approve / deny workflow - ICD-10 search and
doctor-managed local entries with logs - Doctor-only medical history -
Doctor-only clinical records with signed-record protection - Centralized
audit history - Role- and practice-scoped authorization

Do not include a patient portal, pharmacy dispensing, billing,
appointment automation, laboratory integrations, or multi-branch
enterprise administration in this first scope unless they become
explicit priorities. The schema and architecture should leave room for
them without prematurely building them.

------------------------------------------------------------------------

# 12. Decisions to confirm before detailed development

The following are the highest-impact decisions:

1.  **Practice model:** Should one practice initially belong to one
    doctor, while the database supports multiple doctors per practice?
2.  **Staff roles:** Can one staff member have multiple roles in the
    same practice, or one role per practice?
3.  **Patient directory access:** Do all staff in a practice see the
    full patient directory, or can doctors restrict staff to selected
    patients?
4.  **Patient creation:** Can staff register a patient directly, or must
    a doctor create/confirm the patient first?
5.  **Approval ownership:** When a patient has multiple doctors, should
    each practice's assigned doctor approve only requests made in that
    practice?
6.  **Clinical record visibility:** Should a doctor see only records
    they authored, or all records within their own practice?
    Cross-practice records should remain restricted unless explicitly
    shared.
7.  **ICD-10 source:** Which catalogue/version should be the official
    source, and should custom codes be practice-specific or shared?
8.  **Patient portal:** Should patients be able to request demographic
    changes in a later phase, with doctor approval just like
    staff-submitted changes?

**Recommended default:** Start with one doctor-owned practice per
doctor, support multiple doctors per practice in the schema, one role
per staff membership, full patient-directory access for authorized staff
within their practice, staff-created patient drafts/registrations,
practice-specific doctor approval, and no cross-doctor clinical-record
sharing by default.

------------------------------------------------------------------------

## Final implementation note

Treat this document as the product and engineering blueprint for the
first MEDICORE release. Before writing production migrations, convert
the logical schema into reviewed ERD diagrams and migration files,
confirm the unresolved business rules, and define the API contracts.
Build the authorization and audit foundations first; every later module
depends on them.

------------------------------------------------------------------------

# 13. Module documentation system and AI-assisted development rules

## 13.1 Documentation is a required part of every module

Every MEDICORE module must have its own folder under `docs/modules/`
(for example, `docs/modules/demographics/`). This folder is the module's
maintained technical and functional reference. It must
describe how the module currently works, not merely how it was originally
planned.

Documentation is a first-class project deliverable. A feature is not
considered complete when only the code has changed: the relevant
documentation, tests, and implementation must agree.

The documentation system has two purposes:

1. **Preserve system knowledge.** Developers and future team members can
   understand the module's workflows, rules, dependencies, and current
   implementation without relying on verbal explanations from the
   original developer.
2. **Give AI coding assistants reliable context.** Before proposing a
   plan, changing code, debugging, refactoring, or adding a feature, an
   AI assistant must inspect the relevant module documentation and
   follow the documented current behavior and constraints.

The docs describe the actual implemented system. If the implementation
and docs disagree, the developer/AI must investigate the discrepancy,
determine the intended behavior, and update the implementation or docs
as appropriate. Do not blindly assume either source is correct.

## 13.2 Suggested project structure

Use a central documentation index under root `docs/`, with one maintained
documentation folder per business module under `docs/modules/`. Keep the
source-code layout consistent with the structure below.

```text
MEDICORE/
├── src/
│   ├── app/            # one folder per business module (routes)
│   ├── components/     # atoms / molecules / organisms / ui, plus pdf, excel, dashboards, providers
│   ├── hooks/
│   ├── types/
│   ├── utilities/
│   ├── lib/
│   └── workers/
├── playwright-tests/   # E2E: tests, pages, fixtures, helpers, data
├── docs/
│   ├── README.md                 # Documentation home and navigation
│   ├── architecture/
│   │   ├── system-overview.md
│   │   ├── application-architecture.md
│   │   ├── data-architecture.md
│   │   └── security-and-authorization.md
│   ├── database/
│   │   ├── erd.md
│   │   ├── data-dictionary.md
│   │   └── migration-conventions.md
│   ├── api/
│   │   ├── api-conventions.md
│   │   └── error-handling.md
│   ├── modules/        # one docs folder per business module (canonical)
│   │   ├── authentication/
│   │   │   ├── README.md
│   │   │   ├── workflows.md
│   │   │   ├── business-rules.md
│   │   │   ├── data-model.md
│   │   │   ├── api.md
│   │   │   ├── permissions.md
│   │   │   ├── ui.md
│   │   │   ├── integrations.md
│   │   │   ├── troubleshooting.md
│   │   │   └── changelog.md
│   │   ├── practices/
│   │   ├── staff/
│   │   ├── patients/
│   │   ├── demographics/
│   │   ├── icd10/
│   │   ├── medical-history/
│   │   ├── clinical-records/
│   │   └── audit/
│   ├── design/         # approved project-sized design docs
│   │   └── YYYY-MM-DD-<topic>-design.md
│   ├── usage/          # how to drive the product in a browser
│   │   └── 00-access.md
│   ├── ai/
│   │   ├── development-workflow.md
│   │   └── documentation-rules.md
│   ├── decisions/
│   │   └── architecture-decision-records/
│   ├── incidents/      # dated incident notes (create when needed)
│   └── archive/        # retired docs — keep, do not maintain
├── .cursor/skills/     # Cursor agent skills (design-doc, unslop)
├── .claude/skills/     # Claude Code skills (keep in sync with .cursor/skills)
├── scripts/ci/
├── public/
├── Dockerfile
├── deploy.sh
├── bitbucket-pipelines.yml
├── CLAUDE.md
└── AGENTS.md
```

Module behavior is documented under `docs/modules/<module>/`, not under
`src/`. An optional `src/app/<module>/AGENTS.md` may exist only as a short
pointer to that module's docs folder when wrong assumptions are expensive;
it must not become a second source of truth.

If the project uses a different folder layout (for example, separate
frontend and backend repositories), preserve the same principle:
documentation must be easy to find and clearly associated with the
module it describes. A module may have submodules; each independently
maintained submodule should have its own docs when its behavior is
substantial enough to warrant it.

## 13.3 Required contents of each module's docs folder

Each module's documentation lives under `docs/modules/<module>/`. It
should include the following documents. Small modules may combine closely
related documents, but must not omit the information.

| Document | Required content |
|---|---|
| `README.md` | Module purpose, scope, key features, dependencies, entry points, links to the other module docs, and current implementation status |
| `workflows.md` | Detailed step-by-step workflows, actors, states, transitions, alternate paths, failure paths, and resulting side effects |
| `business-rules.md` | Validation rules, constraints, calculations, defaults, edge cases, and rules that must not be changed casually |
| `data-model.md` | Tables, columns, relationships, constraints, indexes, ownership, lifecycle, and data-retention behavior |
| `api.md` | Endpoints/operations, request and response shapes, authorization requirements, validation, status codes, and error behavior |
| `permissions.md` | Roles, permission matrix, resource scope, ownership checks, and examples of allowed and denied access |
| `ui.md` | Screens, routes, components, forms, states, user interactions, loading/empty/error states, and responsive behavior |
| `integrations.md` | External services, internal module dependencies, events, queues, notifications, and integration failure handling |
| `troubleshooting.md` | Known issues, common errors, diagnostic steps, safe recovery procedures, and operational notes |
| `changelog.md` | Dated summary of meaningful behavior, schema, API, UI, security, and bug-fix changes |

For a module that does not use an API, integration, or particular UI
surface, state that it is not applicable in its README rather than
creating misleading documentation.

## 13.4 Documentation must explain the real workflow in detail

Avoid documentation that only lists features or repeats function and
file names. A new developer or AI assistant should be able to answer
these questions from the docs:

- Who can start this workflow, and under which practice/patient context?
- What must already exist before the workflow can begin?
- What are the exact steps from start to completion?
- What statuses can the record enter, and which transitions are valid?
- Which role can perform each transition?
- What validations run, and where are they enforced?
- Which database records are created, updated, or versioned?
- Which audit events, notifications, or other side effects occur?
- What happens if a step fails or two users act at the same time?
- Which other modules depend on this behavior?
- What must never be exposed to an unauthorized role?
- How can a developer test the normal, edge, and failure paths?

Include concrete examples where they clarify behavior. For workflows with
multiple states, include a state-transition diagram or a clear
state-transition table. For complicated operations, document transaction
boundaries and rollback behavior.

## 13.5 Mandatory AI pre-task procedure

### Which process to follow

Agents must choose the correct path before writing product code:

| Kind of work | Process |
|---|---|
| **In-plan phase work** already specified in this implementation plan (auth, patients, ICD-10, demographics, clinical records, …) | Follow this plan and the relevant `docs/modules/<module>/` docs. Update module docs in the same change when behavior changes (§13.6). Do **not** require a new `docs/design/` document solely to rebuild what this plan already specifies. |
| **Out-of-plan, ambiguous, or project-sized** work not fully covered here | Use the `design-doc` skill (`.cursor/skills/design-doc/` / `.claude/skills/design-doc/`): interview → size → write `docs/design/YYYY-MM-DD-<topic>-design.md` → **user approval** → implementation plan → code. No product code until approved (reading and exploring are fine). |
| **Quick, clear tasks** (copy, rename, one-component fix) | May skip a written design; still read relevant module docs and match existing patterns. |

Two sources of truth for product behavior in initial scope:

1. **This implementation plan** — phased delivery, schema, roles, API map, and module behavior already in scope.
2. **`docs/design/`** — approved specs for new or project-sized changes beyond this plan.

Canonical module detail always lives in `docs/modules/<module>/` once a module exists. Prefer linking into those docs over restating workflows in chat.

### Pre-task checklist

Before an AI coding assistant executes a task or proposes a technical
implementation plan, it must:

1. Read root `AGENTS.md` / `CLAUDE.md`, then `docs/README.md` and the AI development rules (`docs/ai/`).
2. Decide whether the work is in-plan, out-of-plan (design-doc), or a quick clear task (table above).
3. Identify every module affected by the requested task.
4. Read each affected module's `docs/modules/<module>/README.md` and all relevant
   workflow, business-rule, data-model, API, permission, UI, and
   troubleshooting documents. For in-plan work that is not yet documented
   under `docs/modules/`, read the corresponding sections of this plan.
5. Inspect the related implementation, tests, database migrations, and
   recent changes. Documentation is essential context, but it does not
   replace checking the actual code.
6. Trace dependencies into other modules when the task crosses module
   boundaries, and read those modules' docs as well.
7. Summarize its understanding of the current behavior, relevant
   constraints, affected files/modules, and any conflicts or unknowns
   before making changes.
8. If documentation is missing, incomplete, or contradicts the code,
   stop making assumptions. Investigate the implementation and tests,
   then document the verified current behavior or ask the developer
   about unresolved product decisions.

The AI must not invent a new workflow simply because it is easier to
implement. Existing documented business rules remain in force unless
the task explicitly requests a change and the developer approves the
resulting behavior.

For a small bug fix, the AI may keep its investigation concise, but it
must still read the relevant module docs and understand the surrounding
workflow before editing code.

## 13.6 Mandatory documentation update after every change

Whenever a developer or AI makes a change, update the documentation for
every affected module as part of the same task. This includes:

- New features and changes to existing features
- Bug fixes, including changes to edge-case or error behavior
- UI/UX changes that alter screens, routes, forms, or user interactions
- API additions, removals, or request/response changes
- Database schema, migration, index, constraint, or data lifecycle changes
- Permission, role, access-scope, or security changes
- Workflow, status, validation, or business-rule changes
- Integration, notification, background-job, or event changes
- Refactoring that changes module boundaries or important implementation
  behavior
- Configuration changes that affect how a module operates

The AI must update the relevant detailed document(s), the module
`README.md` if the module overview or status changed, and the
`changelog.md`. Do not update every document mechanically if it is
unaffected; update all documents whose statements are no longer accurate.

A documentation update must describe the new behavior, not merely say
"updated" or "fixed bug." For bug fixes, record the previous incorrect
behavior, the corrected behavior, the cause when known, and any
regression test added. For a schema change, document the migration and
the impact on existing data. For a permission change, document both
newly allowed and newly denied access.

## 13.7 Definition of done for code changes

A task is not complete until all applicable items are satisfied:

- [ ] Relevant module documentation was read before implementation.
- [ ] Existing workflows and business rules were preserved or explicitly
      changed with approval.
- [ ] Code and database migrations are complete.
- [ ] Tests cover the intended behavior and important edge cases.
- [ ] Relevant module docs reflect the implemented behavior.
- [ ] Module changelog entries are added.
- [ ] Root architecture, API, database, or security docs are updated if
      the change affects cross-module behavior.
- [ ] No documentation describes planned behavior as if it were already
      implemented.
- [ ] Documentation links and diagrams affected by the change are valid.

For pull requests, include a short **Documentation impact** section
stating which module docs were updated or why no documentation change
was necessary. Reviewers should treat missing required documentation as
a reason to request changes.

## 13.8 Documentation quality and maintenance rules

- Keep docs in Markdown and commit them to version control alongside
  the source code.
- Write in clear, direct language. Explain domain terms and avoid
  unexplained abbreviations.
- Prefer linking to a single authoritative explanation over copying
  the same rules into multiple documents.
- Mark the status of information as **Implemented**, **Planned**, or
  **Deprecated** where confusion is possible.
- Include the last-reviewed date and, when useful, the relevant module
  version or migration reference.
- Keep examples synthetic. Never put real patient names, medical
  records, credentials, tokens, or other sensitive production data in
  documentation.
- Do not document secrets or operational credentials.
- Keep diagrams and examples synchronized with the implementation.
- Record significant architectural decisions in an Architecture
  Decision Record (ADR), including context, decision, alternatives,
  consequences, and date.
- Do not use the changelog as a substitute for detailed workflow or
  business-rule documentation.
- If a module is renamed, split, merged, or moved, update the
  documentation index and links.

## 13.9 AI task prompt convention

The project should include an AI instruction file at the repository
root (for example, `AGENTS.md`, or the equivalent supported by the
chosen AI development environment). It should point to the root
documentation and enforce the pre-task and post-task rules in this
section.

Suggested instruction:

> Before planning or changing MEDICORE, read `docs/README.md`, the
> relevant `docs/modules/<module>/` files, and the repository's AI development
> instructions. Identify the affected modules and understand their
> current workflows, business rules, data model, APIs, UI, and
> permissions. Inspect the implementation and tests before making
> assumptions. Do not change established behavior unless the task
> explicitly requires it. After any code, schema, UI, API, workflow,
> permission, or bug-fix change, update the affected module
> documentation and changelog in the same task. Keep documentation
> consistent with the actual code. Report which docs were read and
> updated, and identify any unresolved discrepancy.

This instruction file should be short and direct; the detailed policy
should remain in the version-controlled documentation so it can be
maintained centrally.

## 13.10 Rollout of the documentation system

Implement documentation from the beginning rather than trying to
reconstruct system knowledge after the application grows.

1. During Phase 0, create the root documentation structure, AI
   instruction file, module documentation template, and definition of
   done.
2. When a module is introduced, create its `docs/modules/<module>/`
   folder and initial documents before or alongside its first implementation.
3. During development, update docs in the same pull request as the
   relevant implementation change.
4. During code review, verify that documentation matches code, tests,
   and migrations.
5. Before each release, review the affected module docs and root
   architecture references for accuracy.
6. When onboarding a new developer or AI assistant, direct them to the
   root documentation index and require them to follow the pre-task
   procedure.

**Core rule:** MEDICORE's module documentation is the shared memory of
the project. Developers should not need to repeatedly explain existing
system behavior to an AI assistant or a new team member. The AI must
read the maintained docs first, verify them against the code, and keep
them current as part of every change.

## 13.11 Per-module test documentation and test suites

In addition to functional and technical documentation, every module must
have a dedicated `tests/` folder under `docs/modules/<module>/`. This folder
will contain the module's unit-test and regression-test specifications
and, where appropriate, executable test files or test-case definitions.
The purpose is to make each module's expected behavior explicit and
repeatable, so changes can be verified without relying on a developer's
memory.

Recommended structure:

```text
docs/
└── modules/
    └── demographics/
        ├── README.md
        ├── workflows.md
        ├── business-rules.md
        ├── data-model.md
        ├── api.md
        ├── permissions.md
        ├── ui.md
        ├── integrations.md
        ├── troubleshooting.md
        ├── changelog.md
        └── tests/
            ├── README.md
            ├── unit-tests.md
            ├── regression-tests.md
            ├── test-data.md
            └── scenarios/
                ├── create-demographic-request.md
                ├── submit-for-approval.md
                ├── approve-or-deny-request.md
                └── concurrent-editing.md
```

The `docs/modules/<module>/tests/` folder is the module's test plan and
test-case reference. Executable end-to-end tests live under
`playwright-tests/`. Other automated tests should live in the locations
supported by the project's chosen test runner and repository conventions
(for example, colocated `*.test.ts` files or a module-level `__tests__/`
directory). Do not store only prose test descriptions and assume that
tests have been automated. The docs must link each documented test case
to its executable test file, test name, or tracking issue when automation
is not yet available.

### Required test documentation

- `README.md`: how to run this module's tests, prerequisites, test
  commands, dependencies, and links to test suites.
- `unit-tests.md`: unit-test coverage for functions, components,
  validation, state transitions, permission policies, and other
  isolated behavior.
- `regression-tests.md`: scenarios that protect previously working
  behavior, including bugs fixed in the past and interactions with
  neighboring modules.
- `test-data.md`: synthetic fixtures, factories, seed data, setup and
  teardown rules. Never include real patient data or production secrets.
- `scenarios/`: detailed test scenarios for important workflows, edge
  cases, negative cases, and failure paths.

For every test case, document:
- A unique test-case ID.
- The behavior or requirement being verified.
- Preconditions and required test data.
- The steps or input.
- The expected result.
- The relevant role and access scope.
- Whether it is a unit, integration, regression, or end-to-end test.
- The automated test file/name or a clear note explaining why it is
  currently manual.
- The date and change/bug reference when the test was added or revised.

### Test maintenance is mandatory for every change

Whenever a feature is added, existing behavior is changed, a bug is
fixed, or a refactor affects behavior, the developer or AI assistant
must review and update the affected module's test documentation and
automated tests in the same task.

This includes:

1. Add unit tests for new or changed isolated logic.
2. Add or update integration tests when database behavior, API
   contracts, transactions, permissions, or module interactions change.
3. Add regression tests for every fixed bug so the same defect is less
   likely to return.
4. Update end-to-end scenarios when a user-visible workflow or
   multi-step process changes.
5. Update `docs/modules/<module>/tests/` so the test plan and expected
   behavior match the new implementation.
6. Update the module changelog and other affected module documentation.

Do not delete or weaken an existing test merely to make a change pass.
If an expected behavior is intentionally changed, update the requirement,
test case, and documentation together, and make the reason clear in the
change description.

### Mandatory post-change test execution

After implementing a feature, update, refactor, or bug fix, the developer
or AI assistant must run the relevant automated tests before declaring
the task complete.

Required execution sequence:

1. Run the changed module's unit tests.
2. Run the changed module's regression tests.
3. Run relevant integration tests for affected APIs, database
   operations, authorization policies, and cross-module behavior.
4. Run relevant end-to-end tests for changed user workflows.
5. Run the broader project test suite when the change could affect
   shared components, shared services, authorization, database schema,
   routing, or multiple modules.
6. Run applicable static checks such as type checking, linting, and
   build verification.
7. Review failures, fix defects caused by the change, and rerun the
   affected tests. Continue until the required checks pass or a
   documented blocker is identified.

The AI must report which commands it actually ran and the result of
each. It must never claim that tests passed if they were not executed.
If tests cannot run because of missing services, environment variables,
test data, dependencies, or infrastructure, the AI must state the
specific blocker, identify which checks remain unverified, and provide
the exact command(s) needed to run them. A skipped test is not a passing
test.

### Regression coverage expectations

Regression tests must cover more than the exact happy path of the
latest change. For each affected module, consider:

- Previously fixed defects and their original reproduction steps.
- Existing successful workflows that use the changed code.
- Role and permission boundaries, including denied access.
- Tenant/practice and patient ownership isolation.
- Invalid, missing, duplicate, stale, or conflicting data.
- State transitions and attempts to repeat an action.
- Database constraints, transaction rollback, and partial failure.
- API validation and error responses.
- UI loading, empty, success, validation-error, and server-error states.
- Relevant interactions with dependent modules.

For MEDICORE, tests involving patients and clinical information must
use synthetic data. Permission tests must verify authorization at the
backend/API layer, not only by hiding buttons or screens in React.

### Definition of done — expanded testing checklist

A feature, update, refactor, or bug fix is not complete until all
applicable items are satisfied:

- [ ] Relevant module documentation was read before implementation.
- [ ] Existing workflows and business rules were preserved or explicitly
      changed with approval.
- [ ] Unit tests were added or updated.
- [ ] Regression tests were added or updated, including a test for each
      bug fix.
- [ ] Integration and end-to-end tests were updated where applicable.
- [ ] Test-case documentation under the module's
      `docs/modules/<module>/tests/` folder matches the implementation.
- [ ] The changed module's unit and regression tests were executed.
- [ ] Relevant integration and end-to-end tests were executed.
- [ ] Broader project tests were executed when the impact warrants it.
- [ ] Type checking, linting, and build checks were run where configured.
- [ ] All required checks passed, or remaining blockers are explicitly
      documented and the task is not represented as fully verified.
- [ ] Module docs and changelog were updated in the same task.
- [ ] The pull request includes the test commands run and their results.

### AI instructions for testing

Add these requirements to the repository's `AGENTS.md` or equivalent
AI instruction file:

> Before changing a module, read its documentation and its
> `docs/modules/<module>/tests/` folder. Identify the existing unit, regression,
> integration, and end-to-end tests relevant to the task. When adding
> functionality, changing behavior, or fixing a bug, update or add the
> appropriate automated tests and test-case documentation. After the
> implementation is complete, run the changed module's unit and
> regression tests, plus relevant integration and end-to-end tests.
> Run broader project checks when shared functionality or multiple
> modules may be affected. Do not report a test as passing unless you
> actually ran it and observed a successful result. If a test cannot be
> run, state why and identify it as unverified. Update module docs,
> tests, and changelog in the same task.

**Core rule:** Every code change must be accompanied by the appropriate
test changes, and every required test must be executed after the change.
The goal is not only to confirm that the new feature or fix works, but
also to detect unintended side effects and prevent previously working
MEDICORE functionality from breaking.
