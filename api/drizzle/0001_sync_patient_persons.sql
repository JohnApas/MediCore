-- Approved demographic changes used to update only patient_demographics_versions,
-- leaving persons with the details captured at registration. Copy each patient's
-- current approved version onto their persons row.
UPDATE "persons" AS p
SET
  "first_name" = v."first_name",
  "middle_name" = v."middle_name",
  "last_name" = v."last_name",
  "suffix" = v."suffix",
  "date_of_birth" = v."date_of_birth",
  "updated_at" = now()
FROM "patient_profiles" AS pp
JOIN "patient_demographics_versions" AS v ON v."id" = pp."current_demographics_version_id"
WHERE p."id" = pp."person_id"
  AND (
    p."first_name" IS DISTINCT FROM v."first_name"
    OR p."middle_name" IS DISTINCT FROM v."middle_name"
    OR p."last_name" IS DISTINCT FROM v."last_name"
    OR p."suffix" IS DISTINCT FROM v."suffix"
    OR p."date_of_birth" IS DISTINCT FROM v."date_of_birth"
  );
