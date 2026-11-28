import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";
import { ApiError } from "./errors.js";

export type DiagnosisInput = {
  icd10CodeId?: string;
  code?: string;
  description?: string;
  diagnosisType: string;
  notes?: string;
};

export async function resolveDiagnosisSnapshots(
  db: PostgresJsDatabase<typeof schema>,
  inputs: DiagnosisInput[],
): Promise<
  {
    icd10CodeId: string | null;
    codeSnapshot: string;
    descriptionSnapshot: string;
    diagnosisType: string;
    notes: string | null;
  }[]
> {
  const out: {
    icd10CodeId: string | null;
    codeSnapshot: string;
    descriptionSnapshot: string;
    diagnosisType: string;
    notes: string | null;
  }[] = [];

  for (const d of inputs) {
    let code = d.code?.trim() ?? "";
    let description = d.description?.trim() ?? "";
    let icd10CodeId: string | null = d.icd10CodeId ?? null;

    if (d.icd10CodeId) {
      const rows = await db
        .select()
        .from(schema.icd10Codes)
        .where(eq(schema.icd10Codes.id, d.icd10CodeId))
        .limit(1);
      const row = rows[0];
      if (!row) {
        throw new ApiError(400, `ICD-10 code not found: ${d.icd10CodeId}`, "invalid_icd10");
      }
      code = row.code;
      description = row.description;
      icd10CodeId = row.id;
    }

    if (!code || !description) {
      throw new ApiError(400, "Each diagnosis requires code and description", "invalid_diagnosis");
    }

    out.push({
      icd10CodeId,
      codeSnapshot: code.toUpperCase(),
      descriptionSnapshot: description,
      diagnosisType: d.diagnosisType,
      notes: d.notes ?? null,
    });
  }

  return out;
}

export function recordRowToSnapshot(
  record: typeof schema.clinicalRecords.$inferSelect,
  diagnoses: (typeof schema.clinicalDiagnoses.$inferSelect)[],
) {
  return {
    encounterDate: record.encounterDate.toISOString(),
    recordType: record.recordType,
    chiefComplaint: record.chiefComplaint,
    historyOfPresentIllness: record.historyOfPresentIllness,
    physicalExamination: record.physicalExamination,
    assessment: record.assessment,
    plan: record.plan,
    status: record.status,
    diagnoses: diagnoses.map((d) => ({
      icd10CodeId: d.icd10CodeId,
      codeSnapshot: d.codeSnapshot,
      descriptionSnapshot: d.descriptionSnapshot,
      diagnosisType: d.diagnosisType,
      notes: d.notes,
    })),
  };
}

export async function replaceClinicalDiagnoses(
  db: PostgresJsDatabase<typeof schema>,
  clinicalRecordId: string,
  userId: string,
  inputs: DiagnosisInput[],
) {
  await db
    .delete(schema.clinicalDiagnoses)
    .where(eq(schema.clinicalDiagnoses.clinicalRecordId, clinicalRecordId));

  const resolved = await resolveDiagnosisSnapshots(db, inputs);
  if (resolved.length === 0) return;

  await db.insert(schema.clinicalDiagnoses).values(
    resolved.map((d) => ({
      clinicalRecordId,
      icd10CodeId: d.icd10CodeId,
      codeSnapshot: d.codeSnapshot,
      descriptionSnapshot: d.descriptionSnapshot,
      diagnosisType: d.diagnosisType,
      notes: d.notes,
      createdByUserId: userId,
    })),
  );
}