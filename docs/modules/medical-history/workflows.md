# Medical history workflows

## View history (doctor)

1. Open **Patients** → patient profile.
2. Choose **Medical history** (doctor-only link).
3. Sections list active items with source and last-updated metadata.

## Add entry

1. In a section, click **Add**.
2. Enter structured fields (e.g. substance for allergies) and notes.
3. Save → audit `created` and change log row.

## Archive entry

1. Click **Archive** on an active item.
2. Item moves to archived list; change log and audit retain prior values.

## Change timeline

`GET /api/v1/medical-history/:id/history?practiceId=` returns item-level change logs for audit review.