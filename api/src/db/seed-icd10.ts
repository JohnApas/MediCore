import { eq } from "drizzle-orm";
import { closeDb, getDb } from "./client.js";
import * as schema from "./schema.js";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

const samples = [
  {
    code: "I10",
    description: "Essential (primary) hypertension",
    categoryCode: "I10-I16",
    source: "who",
    sourceVersion: "icd-10-2019",
    isCustom: false,
  },
  {
    code: "E11.9",
    description: "Type 2 diabetes mellitus without complications",
    categoryCode: "E10-E14",
    source: "who",
    sourceVersion: "icd-10-2019",
    isCustom: false,
  },
  {
    code: "J06.9",
    description: "Acute upper respiratory infection, unspecified",
    categoryCode: "J00-J99",
    source: "who",
    sourceVersion: "icd-10-2019",
    isCustom: false,
  },
  {
    code: "R50.9",
    description: "Fever, unspecified",
    categoryCode: "R50-R69",
    source: "who",
    sourceVersion: "icd-10-2019",
    isCustom: false,
  },
] as const;

const db = getDb(connectionString);

for (const row of samples) {
  const existing = await db
    .select({ id: schema.icd10Codes.id })
    .from(schema.icd10Codes)
    .where(eq(schema.icd10Codes.code, row.code))
    .limit(1);

  if (existing[0]) continue;

  await db.insert(schema.icd10Codes).values({
    code: row.code,
    description: row.description,
    categoryCode: row.categoryCode,
    source: row.source,
    sourceVersion: row.sourceVersion,
    status: "active",
    isCustom: row.isCustom,
  });
}

console.log("ICD-10 sample catalogue seeded.");
await closeDb();