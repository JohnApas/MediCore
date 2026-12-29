ALTER TABLE "patient_demographics_versions" ADD COLUMN "gender" varchar(32);--> statement-breakpoint
-- Sex used to live only on persons. Copy it onto every existing version of that
-- patient so demographic history starts complete.
UPDATE "patient_demographics_versions" AS v
SET "gender" = p."gender"
FROM "patient_profiles" AS pp
JOIN "persons" AS p ON p."id" = pp."person_id"
WHERE v."patient_id" = pp."id"
  AND v."gender" IS DISTINCT FROM p."gender";
