# MEDICORE --- Implementation Plan

> **ARCHIVED — 2026-11-28.** Coding agents must **not** use this document for scope,
> planning, or completion checks. Current behavior: `docs/modules/` and `docs/usage/`.
> Open blueprint items: [`../not-yet-done.md`](../not-yet-done.md). Active execution:
> [`../development-roadmap.md`](../development-roadmap.md).

## Frontend UI/UX, PostgreSQL Database Design, and Phased Module Delivery

**Product:** MEDICORE\
**Tagline:** Healthcare, intelligently connected.\
**Frontend:** React (`medicore-fe/` — see §3.5)\
**Backend:** Hono API (`medicore-be/`)\
**Database:** PostgreSQL (backend package only)\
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

All frontend code lives under **`medicore-fe/src/`** (see §3.5). During the
transitional layout, the same tree may still sit at repo-root `src/` until
the `medicore-fe/` rename is complete.

``` text
medicore-fe/src/     # transitional: src/ at repo root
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

Keep module route code together under `medicore-fe/src/app/<module>/`.
Place shared UI in `components/` and shared fetch helpers in `utilities/`
(for example `api-client.ts` calling `/api/v1` through the Vite dev proxy).
Avoid placing all pages, API calls, and form logic in a single large
component. **Do not** open database connections or import ORM/schema code
in the frontend package.

## 3.2 Backend/API

React must not connect directly to PostgreSQL. All persistence goes through
**`medicore-be/`** (Hono + Drizzle in the Phase 1–4 baseline).

Logical architecture:

``` text
medicore-fe/   React + TypeScript (Vite)
       |
       | HTTPS / JSON /api/v1  (dev: Vite proxy → :3000)
       v
medicore-be/   Hono API
  ├── Authentication / sessions
  ├── Authorization / policy checks
  ├── User and practice services
  ├── Patient and approval services
  ├── ICD-10 service
  ├── Clinical-record service (later phases)
  └── Audit service
       |
       v
PostgreSQL
```

Authorization, validation, transactions, and audit creation **must** happen
in `medicore-be/`. UI affordances (hidden buttons) are not security controls.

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

## 3.5 Repository layout: separate frontend and backend packages

MEDICORE follows the same maintainability model as the **digits** monorepo:
**two sibling application folders**, each with its own `package.json`,
`src/`, **`docs/` subset**, and **`AGENTS.md` / `CLAUDE.md`**. The git
repository may also hold shared orchestration (`docker-compose.yml`, this
implementation plan, ADRs).

### Normative target layout

``` text
MediCore/                          # git repository root
├── README.md                      # points to medicore-fe + medicore-be
├── docker-compose.yml             # shared Postgres (local dev)
├── MEDICORE-implementation-plan.md
├── package.json                   # optional npm workspaces orchestrator
├── docs/                          # optional: thin root index + ADRs only
│   ├── README.md                  # links FE usage index + BE docs index
│   └── decisions/                 # cross-cutting ADRs
│
├── medicore-fe/                   # browser application ONLY
│   ├── src/                       # §3.1 application areas
│   ├── public/
│   ├── playwright-tests/          # E2E (when added)
│   ├── docs/
│   │   ├── usage/                 # browser guides for agents (§13)
│   │   └── design/                # approved UI-facing designs (optional)
│   ├── vite.config.ts             # dev proxy /api → medicore-be
│   ├── package.json
│   ├── AGENTS.md                  # FE agent rules → docs/usage/README.md
│   └── CLAUDE.md
│
└── medicore-be/                   # API + DB ONLY
    ├── src/                       # Hono routes, services, middleware
    ├── drizzle.config.ts
    ├── docs/
    │   ├── README.md              # BE documentation index
    │   ├── modules/<module>/module.md
    │   ├── database/
    │   ├── api/
    │   ├── architecture/          # API/DB/security overview
    │   ├── dev/testing.md
    │   ├── incidents/
    │   └── archive/
    ├── package.json
    ├── .env                       # DATABASE_URL, SESSION_SECRET, CORS_ORIGIN
    ├── AGENTS.md                  # BE agent rules → docs/README.md
    └── CLAUDE.md
```

### Transitional layout (Phase 1–4 baseline in repo today)

Until folders are renamed, treat paths as follows. **Behavior** must match
the normative split even when paths differ.

| Concern | Normative (§3.5) | Transitional (current) |
| --- | --- | --- |
| Frontend package | `medicore-fe/` | **Repo root** (`src/`, root `package.json`, Vite) |
| Backend package | `medicore-be/` | **`api/`** workspace `@medicore/api` |
| FE docs (`usage/`) | `medicore-fe/docs/usage/` | `docs/usage/` at root |
| BE docs (`modules/`, `database/`) | `medicore-be/docs/` | `docs/modules/`, `docs/database/`, `docs/api/` at root |
| FE agent entry | `medicore-fe/AGENTS.md` | Root `AGENTS.md` (trim to FE; link BE) |
| BE agent entry | `medicore-be/AGENTS.md` | **`api/AGENTS.md`** (add per §13.10) |
| Local API port | `:3000` | `:3000` |
| Local UI port | `:5173` | `:5173` |
| DB access | `medicore-be` only | `api/` only |

Phase 0 and ongoing refactors should move documentation and agent files
toward the normative layout without blocking feature delivery.

### Package boundaries

| Concern | `medicore-fe/` | `medicore-be/` |
| --- | --- | --- |
| React routes and components | Yes | No |
| Playwright E2E | Yes | No |
| Hono routes, Drizzle, migrations | No | Yes |
| `docs/usage/` (how to click through UI) | **Yes — only here** | No |
| `docs/modules/*/module.md` (rules, API, schema) | No (link only) | **Yes — only here** |
| PostgreSQL | Never | Yes |

### Communication between packages

- **Production:** browser calls the API origin over HTTPS (`/api/v1/...`).
- **Local dev:** Vite `server.proxy` forwards `/api` to
  `http://localhost:3000`; cookies/CORS use `CORS_ORIGIN=http://localhost:5173`
  on the backend.
- **Contracts:** request/response shapes documented in
  `medicore-be/docs/modules/<module>/module.md` § API and in plan §7.
  The frontend uses `api-client.ts` (or generated clients later)—not
  duplicated server enums unless a shared workspace is introduced (below).

### npm workspaces

Use a root `package.json` with workspaces
`["medicore-fe", "medicore-be"]` (transitional: `["api"]` plus FE at root
until rename). Typical scripts:

- `npm run dev` — Vite UI
- `npm run dev:api` — Hono API
- `npm run typecheck` — both packages

One `npm install` at the repository root is acceptable for a small monorepo.

### Shared code policy

Avoid mirroring backend literals in the frontend (for example role enums in
both `utilities/constants/` and `api/src/lib/`). Prefer, in order:

1. **Backend owns truth** — FE displays labels; server validates.
2. **`packages/shared` workspace** (later) — Zod schemas and enum literals
   imported by both packages.
3. **OpenAPI or typed client generation** (later) — FE types from BE spec.

Do not add new hand-synced duplicate files.

### Documentation per business module (example: demographics)

| Artifact | Package | Path |
| --- | --- | --- |
| Server rules, API, permissions | BE | `medicore-be/docs/modules/demographics/module.md` |
| Browser routes, forms, statuses | FE | `medicore-fe/docs/usage/demographics/demographics.md` |

Cross-link both in the **Purpose** section. Agents on UI tasks read the FE
usage guide first; agents on API/DB tasks read the BE `module.md` first.

### CI and deployment (direction)

Build and deploy **separate artifacts**: static or SSR bundle from
`medicore-fe/`, Node service from `medicore-be/`. Database migrations run
only in the backend pipeline.

### digits reference

| digits | MEDICORE normative |
| --- | --- |
| `digitsv2/` | `medicore-fe/` |
| `digitsv2-be/` | `medicore-be/` |
| `digitsv2/docs/usage/` | `medicore-fe/docs/usage/` |
| `digitsv2-be/docs/` | `medicore-be/docs/` |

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
clinical workflows, including a **digits-style FE/BE package split** (§3.5).

### Repository and packages

-   Keep **frontend** and **backend** as separate installable packages (npm
    workspaces): normative `medicore-fe/` + `medicore-be/`; transitional
    FE at repo root + `api/` for BE until rename.
-   Add **`AGENTS.md` (and `CLAUDE.md`) per package**—FE rules point to
    `docs/usage/`; BE rules point to `medicore-be/docs/README.md` (or
    `api/docs/` during transition).
-   Split documentation trees per §3.5 and §13.2 (usage on FE, modules and
    database docs on BE); keep a thin root `docs/README.md` that links both.
-   `docker-compose.yml` at repo root for shared Postgres; only the backend
    package uses `DATABASE_URL`.
-   Vite dev proxy `/api` → backend `:3000`; no direct DB access from React.

### Frontend

-   Set up React + TypeScript + Vite in **`medicore-fe/`** (transitional:
    repo root).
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

-   Implement API in **`medicore-be/`** (transitional: **`api/`**) with Hono
    (or the selected framework), versioned `/api/v1` routes, and Drizzle
    migrations.
-   Confirm API conventions (§3.2, §7).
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
-   **Frontend and backend run as separate dev processes** (`dev` + `dev:api`)
    with documented ports and env files (§3.5).
-   **Agent onboarding** documents which package to open for UI vs API work.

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

This section replaces the **many-files-per-module** layout with the same
principles used in the **digits** monorepo: **fewer files, stronger indexes,
in-place maintenance**, and **usage docs separated from technical module
docs**. It keeps MEDICORE’s requirements—accurate current behavior, AI
pre-read, permissions, clinical safety, tests—but drops redundant
filenames and per-module `changelog.md` / `docs/modules/.../tests/` trees.

**Core shift**

| Old MEDICORE habit | digits-style habit |
| --- | --- |
| ~10 markdown files per module | **1 canonical file** per module (`module.md`), optional 2nd file only if huge |
| `ui.md` inside `docs/modules/` | **Browser guides** under `docs/usage/` (one file per screen area) |
| `changelog.md` per module | **Git history** + `last_reviewed` in frontmatter; rare **archive/** notes |
| `docs/modules/.../tests/` prose trees | **Executable tests** in repo + **`docs/dev/testing.md`**; module doc links test paths |
| Duplicate rules in every file | **Link** to architecture, API conventions, data dictionary |

---

## 13.1 Documentation is still required—but not one file per topic

Every business module must have **maintained documentation** that describes
**how the module works today**, not the original plan.

**Canonical technical reference (one place per module, backend package only)**

```text
medicore-be/docs/modules/<module>/module.md
```

(Transitional: `docs/modules/<module>/module.md` at repo root until BE docs
move under `api/docs/` or `medicore-be/docs/`.)

That single file is the module’s **server-side** shared memory: workflows,
business rules, data touchpoints, API behavior, permissions, integrations,
troubleshooting, and implementation status—all as **sections** inside
`module.md`, not separate filenames.

**Browser / E2E reference (frontend package only)**

```text
medicore-fe/docs/usage/<area>/<feature>.md
```

(Transitional: `docs/usage/` at repo root.)

Agents driving the UI read **`medicore-fe/docs/usage/`** first (plus
`00-access.md`), not the backend `module.md`, unless they are changing
server rules.

Documentation remains a first-class deliverable: **code, tests, and docs
must agree** before a task is done. If implementation and docs disagree,
investigate, decide intended behavior, then update **code or the correct
package’s docs**—not both left in conflict.

Optional pointer only (not a second source of truth):

```text
medicore-fe/src/app/<module>/AGENTS.md   # link to usage guide + BE module.md
medicore-be/src/.../AGENTS.md              # rare; link to module.md only
```

Full repository layout and transitional path mapping: **§3.5**.

---

## 13.2 Documentation layout across FE and BE packages

Documentation follows the same split as code (§3.5). **Do not** keep one
flat `docs/` tree at the repository root once migration is complete—each
package owns its index and agents read the index for the package they are
editing.

### Normative structure (after migration)

See the tree in **§3.5**. Summary:

| Location | Owns |
| --- | --- |
| `medicore-fe/docs/usage/` | Browser guides, `00-access.md`, `known-issues.md`, usage `README.md` |
| `medicore-fe/docs/design/` | Optional UI-leaning approved designs |
| `medicore-fe/docs/dev/testing.md` | Playwright and FE unit test commands |
| `medicore-be/docs/README.md` | Backend documentation index |
| `medicore-be/docs/modules/` | One `module.md` per business module |
| `medicore-be/docs/database/` | ERD, data dictionary, migration conventions |
| `medicore-be/docs/api/` | Global API and error conventions |
| `medicore-be/docs/dev/testing.md` | API and DB test commands |
| `medicore-be/docs/incidents/`, `archive/` | BE operational notes |
| Repo root `docs/decisions/` | Cross-cutting ADRs (optional) |
| Repo root `docs/README.md` | Thin pointer: links FE usage index + BE docs index |

### Transitional structure (until rename)

| Normative | Transitional |
| --- | --- |
| `medicore-fe/docs/usage/` | `docs/usage/` |
| `medicore-be/docs/modules/` | `docs/modules/` |
| `medicore-be/docs/database/` | `docs/database/` |
| `medicore-be/docs/api/` | `docs/api/` |
| `medicore-fe/AGENTS.md` | Root `AGENTS.md` (FE-focused) |
| `medicore-be/AGENTS.md` | `api/AGENTS.md` |

### Skills and plan

- `.cursor/skills/` and `.claude/skills/` may live at repo root or be
  duplicated by symlink; `design-doc` output may use `medicore-fe/docs/design/`
  or a repo-root `docs/design/` until split.
- **`MEDICORE-implementation-plan.md`** stays at repo root as product scope
  for both packages.

### Optional second file per module (backend only)

Only if `module.md` would exceed ~800 lines or serves an external integrator:

- `module.md` — internal behavior
- `api-contract.md` — stable HTTP contract (optional)

Do **not** recreate `workflows.md`, `business-rules.md`, etc. as separate
files unless promoted to a second file for size—and then split by **audience**,
not by document type.

### FE/BE documentation migration (rollout)

1. **Now:** treat `docs/usage/` as FE docs and `docs/modules/`, `docs/database/`,
   `docs/api/` as BE docs; add `api/AGENTS.md`; split read order in root
   `AGENTS.md`.
2. **Next:** move BE docs under `api/docs/` (or `medicore-be/docs/` after
   rename); move usage under `medicore-fe/docs/` when FE folder is created.
3. **Rename packages:** `git mv api medicore-be`; move root FE assets into
   `medicore-fe/`; update workspaces, Vite paths, and both doc indexes.

Details merged with the 10-file → `module.md` migration in **§13.10**.

---

## 13.3 Required contents: one `module.md` template

Each **`medicore-be/docs/modules/<module>/module.md`** must include the
information below (transitional: `docs/modules/...`).
Use **Markdown sections** (`## Workflows`, `## Business rules`, …).
Small modules may use shorter sections but **must not omit** required
information.

**YAML frontmatter (recommended)**

```yaml
---
module: demographics
status: Implemented          # Implemented | Planned | Deprecated
last_reviewed: 2026-11-28
source: medicore-be/src/...    # BE paths; FE usage docs use medicore-fe/src/app/...
ticket: MEDICORE-123            # optional anchor
---
```

| Section in `module.md` | Replaces old file(s) | Required content |
| --- | --- | --- |
| **Purpose & scope** | `README.md` | Purpose, in/out of scope, key features, dependencies, entry points (routes, jobs), link to **`medicore-fe/docs/usage/...`** for UI |
| **Workflows** | `workflows.md` | Actors, practice/patient context, prerequisites, steps, statuses, valid transitions, failure/concurrency paths, side effects (audit, notifications) |
| **Business rules** | `business-rules.md` | Validation, calculations, defaults, edge cases, rules that need approval to change |
| **Data model** | `data-model.md` | Tables/entities touched, relationships, lifecycle; **link** to `medicore-be/docs/database/data-dictionary.md` for columns—do not copy full dictionary |
| **API** | `api.md` | Endpoints, auth, request/response, errors; or “N/A — UI-only module” |
| **Permissions** | `permissions.md` | Role matrix, scope (practice/patient), allow/deny examples; backend enforcement called out explicitly |
| **Integrations** | `integrations.md` | Other modules, queues, external services, failure handling; or N/A |
| **Troubleshooting** | `troubleshooting.md` | Known issues, diagnostics, safe recovery; link app-wide traps in `medicore-fe/docs/usage/known-issues.md` |
| **Testing** | *(old `tests/` tree)* | **Pointers only**: BE test paths, Playwright spec names in `medicore-fe/`; see `medicore-be/docs/dev/testing.md` and FE testing doc |
| **Implementation notes** | *(part of README)* | Non-obvious code locations, transaction boundaries, idempotency—brief |

**UI behavior** does **not** belong in `module.md` except a one-line link to
the frontend usage guide (for example
`medicore-fe/docs/usage/demographics/demographics.md`).

**`medicore-fe/docs/usage/<feature>.md`** (per screen area) uses the digits usage shape:
Purpose → Pages table (URLs) → Create/Detail → Status workflow → Gotchas.
Frontmatter includes `resource: http://localhost:5173/...` and `timestamp`
(last verified in browser).

For modules with no API or no UI, state **N/A** in the relevant section of
`module.md` and skip the matching usage file.

---

## 13.4 Documentation must still explain real workflows

The quality bar in the old §13.4 is unchanged. A reader (human or AI) must
be able to answer from **`module.md` + linked usage guide**:

- Who can start the workflow, and in which practice/patient context?
- Prerequisites, exact steps, statuses, role per transition?
- Where validations run (UI vs API vs DB)?
- What records and audit events are created?
- Failure, concurrency, and rollback behavior?
- Dependencies on other modules and permission boundaries?

Use state tables or diagrams **inside** the Workflows section of
`module.md`—not a separate `workflows.md`.

---

## 13.5 Mandatory AI pre-task procedure (simplified read list)

### Which process to follow

| Kind of work | Process |
| --- | --- |
| **In-plan phase work** already specified in this implementation plan (auth, patients, ICD-10, demographics, clinical records, …) | Follow this plan and `medicore-be/docs/modules/<module>/module.md` when present (transitional: `docs/modules/...`). Update BE `module.md` and FE usage guides in the same change (§13.6). No new `docs/design/` solely to rebuild in-plan scope. |
| **Out-of-plan, ambiguous, or project-sized work** | `design-doc` skill → `medicore-fe/docs/design/YYYY-MM-DD-<topic>-design.md` (or repo `docs/design/` during transition) → user approval → plan → code. |
| **Quick, clear tasks** | Read affected `module.md` (and usage if UI); match patterns. |

### Pre-task checklist

1. **Identify package** (§3.5): UI → `medicore-fe/` and its `AGENTS.md`
   (transitional: repo root); API/DB → `medicore-be/` and `AGENTS.md`
   (transitional: `api/`).
2. Read that package’s `AGENTS.md` / `CLAUDE.md`, then its doc index
   (`medicore-fe/docs/usage/README.md` or `medicore-be/docs/README.md`;
   transitional: root `docs/README.md` with FE/BE sections).
3. Classify work: in-plan, design-doc, or quick task.
4. List affected modules.
5. Read **`medicore-be/docs/modules/<module>/module.md`** when server
   behavior matters (legacy split files until §13.10 merge).
6. If the task is UI or E2E, read **`medicore-fe/docs/usage/00-access.md`**,
   **`known-issues.md`**, and the specific usage guide.
7. Inspect code, migrations, and tests **in the correct package**; docs do
   not replace code.
8. For cross-package features, read both BE `module.md` and FE usage guide.
9. Summarize current behavior, constraints, and conflicts **before** coding.
10. If docs are missing or wrong, verify in code/tests then fix docs or ask
    product.

Do **not** require reading ten filenames per module—only **`module.md`** plus usage when relevant.

---

## 13.6 Mandatory documentation update after every change

Same triggers as before (features, bugs, UI, API, schema, permissions,
workflows, integrations, refactors). Update rules:

| What changed | Update |
| --- | --- |
| Behavior, rules, API, schema, permissions | **`medicore-be/docs/modules/<module>/module.md`** sections |
| Screens, routes, forms, statuses | **`medicore-fe/docs/usage/...`** guide + `timestamp` |
| Cross-cutting security or schema | `medicore-be/docs/architecture/...` or `database/...` |
| Module renamed/split/merged | Both package indexes + root `docs/README.md`; `git mv` paths |

**Do not** maintain per-module `changelog.md`. Instead:

- Bump **`last_reviewed`** (and usage **`timestamp`**) in frontmatter.
- For rare historical snapshots (e.g. major migration), add
  `docs/archive/YYYY-MM-DD-<module>-notes.md` and link from `module.md`.

Describe **new behavior** in prose in the section you edit; for bug fixes,
note previous vs corrected behavior in **Troubleshooting** or **Business
rules**, not a separate changelog file.

---

## 13.7 Definition of done for code changes

- [ ] Read `module.md` (and usage docs if UI) before implementation.
- [ ] Workflows and rules preserved or explicitly approved changed.
- [ ] Code and migrations complete.
- [ ] Automated tests added/updated; paths referenced in **Testing** section of `module.md`.
- [ ] `module.md` and affected usage guides reflect shipped behavior.
- [ ] FE and BE doc indexes updated if new module or usage guide.
- [ ] Cross-cutting docs updated if needed.
- [ ] No doc claims **Planned** behavior as **Implemented**.
- [ ] PR includes **Documentation impact** (which `module.md` / usage files changed, or why none).

---

## 13.8 Documentation quality and maintenance rules

Unchanged in spirit from the old §13.8, plus:

- **One authoritative module file**—link out; do not copy the permission
  catalogue into every module.
- **Status** in frontmatter: Implemented / Planned / Deprecated.
- **`last_reviewed`** instead of per-module changelog tables.
- Synthetic examples only; no real PHI in docs.
- ADRs in `docs/decisions/` for major architecture choices.
- Renames: update index and links in one PR.

---

## 13.9 AI task prompt convention (short `AGENTS.md`)

```markdown
## Documentation-first (MEDICORE)

Before planning or changing code, open the correct package (§3.5):

**medicore-fe/** (transitional: repo root for UI):
1. Read `medicore-fe/docs/usage/README.md` and the feature usage guide.
2. Read `00-access.md` and `known-issues.md` when driving the UI.

**medicore-be/** (transitional: `api/`):
1. Read `medicore-be/docs/README.md` and each affected `docs/modules/<module>/module.md`.
2. Verify against `medicore-be/src`, migrations, and tests.

Cross-package changes: update BE `module.md` and FE usage in the same PR.
Report which package docs were read and updated.
```

Keep detailed policy in this §13 and `docs/ai/documentation-rules.md`.

---

## 13.10 Rollout and migration from the 10-file layout

**FE/BE doc split** (§3.5, §13.2): complete package-oriented migration in
parallel with module-doc consolidation.

1. **Phase 0:** Add `medicore-be/docs/dev/testing.md` and FE testing doc;
   root or per-package `docs/README.md` with FE/BE tables; `api/AGENTS.md`.
2. **Per module migration:** Merge existing files into one `module.md` using the section template; move UI content to `docs/usage/`; delete empty old filenames after merge.
3. **Remove** `docs/modules/<module>/changelog.md`—fold open items into sections; archive historical changelogs to `docs/archive/` once if needed.
4. **Remove** `docs/modules/<module>/tests/`—move run instructions to **Testing** section + `docs/dev/testing.md`; keep scenario detail in Playwright spec comments or test names, not duplicate prose trees.
5. **New modules:** Create `module.md` + usage guide **with** first implementation PR.
6. **Review / release:** Reviewers check `module.md` + usage `timestamp`, not ten checkboxes.

**Merge cheat sheet (old → new)**

```text
docs/modules/X/README.md           ─┐
docs/modules/X/workflows.md        │
docs/modules/X/business-rules.md   │
docs/modules/X/data-model.md       ├─► docs/modules/X/module.md (sections)
docs/modules/X/api.md              │
docs/modules/X/permissions.md      │
docs/modules/X/integrations.md     │
docs/modules/X/troubleshooting.md  │
docs/modules/X/changelog.md        ─┘   (history → git; optional archive note)

docs/modules/X/ui.md               ──► docs/usage/.../X.md
docs/modules/X/tests/**            ──► module.md § Testing + executable tests
```

---

## 13.11 Testing: executable tests + pointers, not a docs subtree

The old §13.11 required a large `docs/modules/<module>/tests/` folder.
**Keep the discipline; shrink the surface:**

| Requirement | Where it lives |
| --- | --- |
| How to run tests | `medicore-be/docs/dev/testing.md` + FE `docs/dev/testing.md` |
| What covers this module | `module.md` § **Testing** (file paths, spec names, “manual until MEDICORE-###”) |
| Unit / integration tests | Colocated `*.test.ts` or project convention |
| E2E | `medicore-fe/playwright-tests/` with module-oriented folders |
| Regression for bugs | Test case in code + one line in `module.md` Testing or Troubleshooting |

After each change: add/update automated tests, update **Testing** section
if paths change, run tests per the correct package testing doc, report commands in PR.

**Definition of done — testing** (unchanged intent, shorter checklist):

- [ ] Tests added/updated for behavior change and bug fixes.
- [ ] `module.md` § Testing lists relevant suites.
- [ ] Required tests **executed**; results reported; blockers named if skipped.
- [ ] Lint/typecheck/build as configured.

---

## 13.12 Comparison: file count per module

| Layout | Typical files per module |
| --- | ---: |
| Old MEDICORE §13 | 10 module docs + changelog + tests tree (15+) |
| **Current §13** | **1** `module.md` + **0–1** usage guide (+ optional `api-contract.md`) |

**digits reference:** backend modules usually have **no** per-module folder;
domains and API contracts are grouped by topic. MEDICORE keeps **one
`module.md` per business module** because clinical boundaries and
permissions are module-scoped—but not ten files per module.

---

**Core rule (unchanged):** Module documentation is shared memory. Humans
should not re-explain behavior in chat; AI reads **`module.md` and usage
guides** first, verifies against code, and updates those files in the same
task as the code.

*Derived from digits monorepo practices: separate packages `digitsv2/` +
`digitsv2-be/` with split documentation. MEDICORE uses `medicore-fe/` +
`medicore-be/` (§3.5); see §13.2 for transitional paths until rename.*