# Account profile picture, initials circle, and profile log trail

**Status:** Implemented, 2026-12-29.

## Intent

Account Profile lists name and details as labeled fields. People want a
round photo at the top of that card, with their name under it, the way a
profile header usually looks. A photo is optional. The top bar currently
shows a person icon and the name. That control should use the same circle.
Profile changes already write an audit row. Account should show those
changes in a log trail on the right.

## Goals

- Profile on `/app/account` shows a circle at the top of the card.
- If a photo exists, the circle shows that photo.
- If no photo exists, the circle shows the first letter of the first name
  and the first letter of the last name. John Clyde A. Apas shows JA.
- The initials circle uses one logo color. That color stays the same for
  that person.
- The name under the circle is bold. It is first name, then middle name when
  one exists, then last name. John Clyde Apas includes Clyde. The labeled
  First name, Middle name, and Last name rows leave the card, because the
  bold name already shows them.
- Email, birthday, gender, and license stay on the card under the name.
- A photo is optional. The user may take a photo, upload a photo, or drag
  a photo onto the circle.
- The user may remove a photo. The circle then shows the initials again.
- The top bar uses the same circle in place of the person icon and name.
  Clicking it still opens `/app/account`.
- A log trail sits on the right of Profile. Each line shows who made the
  change, which field changed, and when. It does not show old and new
  values.

## Non-goals

- Showing or editing Account for patient users.
- Putting the photo on patient records, staff lists, or practice cards.
- Cropping or editing the photo beyond fitting it in the circle.
- Changing email or password.
- Showing old and new values in the profile log trail.

## Constraints

- Brand colors, solid buttons, and existing modal patterns stay as in
  `AGENTS.md`.
- Initials use teal, cyan, blue, or navy with white letters. White is a
  logo color and is not used as the circle fill.
- Authorization stays on the API. A user may change only their own photo
  and may read only their own profile log.
- Photo files are not public URLs. The browser loads them through an
  authenticated API route.
- Schema changes ship as a committed migration under `api/drizzle/`.
- No new dependency unless `package.json` already has it.

## Decisions

### Profile card

The Profile card is centered on the circle, then the bold name, then email,
birthday, gender, and license. Edit stays on the card and still opens the
current edit modal for name, birthday, gender, and license. Email stays
disabled in that modal.

On a wide screen the log trail is a card to the right of Profile, matching
the Practices tab. On a phone the log trail card is hidden and a history
button opens it in a pop-up, matching Practices.

### Initials and color

Initials are the first character of `firstName` and the first character of
`lastName`, uppercased. Middle name is not used for initials.

This is a builder call. The color is chosen from the user id so it stays
stable. `/auth/me` may return the chosen color, or the client may compute
the same choice from the user id. The four fills are `#36746E`, `#418FAF`,
`#3762E3`, and `#101729`.

### Photo actions

Tapping the Profile circle opens a small menu or pop-up with Take a photo,
Upload a photo, and, when a photo exists, Remove photo. The circle also
accepts a dragged image file.

Take a photo opens the device camera in a live circle inside the pop-up.
Capture freezes the frame, then Retake or Save. With no camera, the pop-up
shows No camera detected.

Accepted files are JPEG, PNG, and WebP. The API rejects other types and
files over 2 MB. The circle crops the image with CSS. The stored file is
the uploaded image.

Remove photo deletes the stored file and clears the stored path. The
initials circle returns at once.

### Top bar

Doctors and staff see the circle in the top bar instead of the Users icon
and name. The circle is the Account link on every screen width. Patients
keep their current top bar.

### Storage

This is a builder call. Add nullable `users.profile_photo_path`. Store
files on disk under `api/uploads/profile-photos/`, named by user id. The
uploads folder is gitignored. Local and pilot deploys keep that folder on
the API host. `GET /auth/me` reports whether a photo exists. The image
itself is served from an authenticated GET that only returns the
signed-in user's photo.

Upload is `POST` multipart to an auth route. Remove is `DELETE` on that
same photo resource. Both require a doctor or staff session.

### Log trail

Profile Save already writes `audit_logs` with `entity_type` `user` and
action `updated`. Photo upload, photo replace, and photo remove write the
same kind of row, with values that say the picture was updated or removed.
A Save that changes nothing writes no audit row. Registration `created`
rows stay out of this trail.

A new authenticated list route returns the signed-in user's own profile
`updated` rows, newest first, paged like the practice log. Each entry is a
plain sentence:

- `Dr. John Clyde Apas updated profile picture`
- `Dr. John Clyde Apas removed profile picture`
- `Dr. John Clyde Apas updated first name`
- `Maria Santos updated license`

Doctors use the `Dr.` prefix. The actor name is first name, middle name
when present, and last name, matching the example. The date and time sit
under the sentence, as on the Practices log trail. One Save that changes
several fields may appear as one line that names each changed field, or as
one line per field. This is a builder call. Naming the fields is required.
Old and new values are omitted.

## Left to the builder

- Circle size on the Profile card and in the top bar.
- Exact photo menu copy and whether it is a pop-up or a small menu.
- Multipart handling with Hono's built-in form parsing.
- Image GET path and cache headers, as long as the route stays
  authenticated and private.
- Documentation updates in the same change: authentication module, usage
  access and practices guides, data dictionary, ERD if the identity
  diagram lists user columns, and the design index.

## Success

A doctor opens Account and sees JA or their photo in a circle, with the
bold name under it, including a middle name when one exists, and email,
birthday, gender, and license below. They take, upload, or drop a photo,
and the circle and the top bar both update. They remove the photo and the
initials return. The log trail on the right shows who changed the picture
or a named field, and when. A staff member without a photo sees their
initials on a stable logo color.
