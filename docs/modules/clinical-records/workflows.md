# Clinical records workflows

## List encounters

**Patients** → patient → **Clinical records** → table of encounter date, type, status.

## Create draft

1. **New encounter** → fill encounter sections and add ICD-10 diagnoses via search.
2. **Create draft** saves `draft` status.

## Sign

1. Open draft → **Sign record**.
2. Version `1` snapshot stored in `clinical_record_versions` (`initial`).
3. Record becomes read-only.

## Amend

1. On signed/amended record → **Amend**.
2. Provide mandatory reason; update allowed fields.
3. New version row (`amendment`); prior signed content preserved in version history.