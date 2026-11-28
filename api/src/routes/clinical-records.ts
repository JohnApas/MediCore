import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import {
  recordRowToSnapshot,
  replaceClinicalDiagnoses,
  type DiagnosisInput,
} from "../lib/clinical-records.js";
import {
  canAmendClinicalRecord,
  canMutateClinicalDraft,
} from "../lib/clinical-record-policy.js";
import { ApiError } from "../lib/errors.js";
import { assertDoctorOnlyPatientAccess } from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const diagnosisSchema = z.object({
  icd10CodeId: z.string().uuid().optional(),
  code: z.string().max(32).optional(),
  description: z.string().max(4000).optional(),
  diagnosisType: z.enum(["primary", "secondary", "differential", "history"]),
  notes: z.string().max(2000).optional(),
});

const clinicalBodySchema = z.object({
  practiceId: z.string().uuid(),
  encounterDate: z.string().datetime(),
  recordType: z.enum(["consultation", "follow_up", "procedure", "other"]),
  chiefComplaint: z.string().max(8000).optional(),
  historyOfPresentIllness: z.string().max(8000).optional(),
  physicalExamination: z.string().max(8000).optional(),
  assessment: z.string().max(8000).optional(),
  plan: z.string().max(8000).optional(),
  diagnoses: z.array(diagnosisSchema).optional(),
});

const draftPatchSchema = clinicalBodySchema.partial().extend({
  practiceId: z.string().uuid(),
});

const signSchema = z.object({
  practiceId: z.string().uuid(),
});

const amendSchema = clinicalBodySchema
  .omit({ practiceId: true })
  .partial()
  .extend({
    practiceId: z.string().uuid(),
    amendmentReason: z.string().min(1).max(2000),
  });

async function loadRecordDiagnoses(db: AuthBindings["Variables"]["db"], recordId: string) {
  return db
    .select()
    .from(schema.clinicalDiagnoses)
    .where(eq(schema.clinicalDiagnoses.clinicalRecordId, recordId));
}

async function getRecordOrThrow(db: AuthBindings["Variables"]["db"], recordId: string) {
  const rows = await db
    .select()
    .from(schema.clinicalRecords)
    .where(eq(schema.clinicalRecords.id, recordId))
    .limit(1);
  const record = rows[0];
  if (!record) {
    throw new ApiError(404, "Clinical record not found", "not_found");
  }
  return record;
}

export function clinicalRecordsRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  app.get("/patients/:patientId/clinical-records", async (c) => {
    const patientId = c.req.param("patientId");
    const practiceId = c.req.query("practiceId");
    const status = c.req.query("status");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation_error");
    }
    const db = c.get("db");
    const userId = c.get("userId");

    await assertDoctorOnlyPatientAccess(db, userId, practiceId, patientId);

    const filters = [
      eq(schema.clinicalRecords.patientId, patientId),
      eq(schema.clinicalRecords.practiceId, practiceId),
    ];
    if (status) {
      filters.push(eq(schema.clinicalRecords.status, status));
    }

    const records = await db
      .select()
      .from(schema.clinicalRecords)
      .where(and(...filters))
      .orderBy(desc(schema.clinicalRecords.encounterDate));

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      patientId,
      entityType: "clinical_record",
      entityId: patientId,
      action: "viewed",
      newValues: { recordCount: records.length },
    });

    return c.json({ data: { records } });
  });

  app.get("/clinical-records/:recordId", async (c) => {
    const recordId = c.req.param("recordId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId is required", "validation_error");
    }
    const db = c.get("db");
    const userId = c.get("userId");

    const record = await getRecordOrThrow(db, recordId);
    if (record.practiceId !== practiceId) {
      throw new ApiError(404, "Clinical record not found", "not_found");
    }

    await assertDoctorOnlyPatientAccess(db, userId, practiceId, record.patientId);

    const diagnoses = await loadRecordDiagnoses(db, recordId);
    const versions = await db
      .select()
      .from(schema.clinicalRecordVersions)
      .where(eq(schema.clinicalRecordVersions.clinicalRecordId, recordId))
      .orderBy(schema.clinicalRecordVersions.versionNumber);

    await writeAudit(db, {
      actorUserId: userId,
      practiceId,
      patientId: record.patientId,
      entityType: "clinical_record",
      entityId: recordId,
      action: "viewed",
    });

    return c.json({
      data: {
        record,
        diagnoses,
        versions,
      },
    });
  });

  app.post("/patients/:patientId/clinical-records", zValidator("json", clinicalBodySchema), async (c) => {
    const patientId = c.req.param("patientId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const { doctorProfileId } = await assertDoctorOnlyPatientAccess(
      db,
      userId,
      body.practiceId,
      patientId,
    );

    const record = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.clinicalRecords)
        .values({
          patientId,
          practiceId: body.practiceId,
          doctorId: doctorProfileId,
          encounterDate: new Date(body.encounterDate),
          recordType: body.recordType,
          chiefComplaint: body.chiefComplaint ?? null,
          historyOfPresentIllness: body.historyOfPresentIllness ?? null,
          physicalExamination: body.physicalExamination ?? null,
          assessment: body.assessment ?? null,
          plan: body.plan ?? null,
          status: "draft",
          createdByUserId: userId,
        })
        .returning();

      if (body.diagnoses?.length) {
        await replaceClinicalDiagnoses(
          tx,
          created.id,
          userId,
          body.diagnoses as DiagnosisInput[],
        );
      }

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId,
        entityType: "clinical_record",
        entityId: created.id,
        action: "created",
        newValues: { status: "draft", recordType: body.recordType },
      });

      return created;
    });

    const diagnoses = await loadRecordDiagnoses(db, record.id);
    return c.json({ data: { record, diagnoses } }, 201);
  });

  app.patch("/clinical-records/:recordId", zValidator("json", draftPatchSchema), async (c) => {
    const recordId = c.req.param("recordId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const existing = await getRecordOrThrow(db, recordId);
    if (existing.practiceId !== body.practiceId) {
      throw new ApiError(404, "Clinical record not found", "not_found");
    }

    const access = await assertDoctorOnlyPatientAccess(
      db,
      userId,
      body.practiceId,
      existing.patientId,
    );

    const patchAllowed = canMutateClinicalDraft(
      existing.status,
      existing.doctorId,
      access.doctorProfileId,
    );
    if (patchAllowed === "invalid_state") {
      throw new ApiError(400, "Only draft records can be edited", "invalid_state");
    }
    if (patchAllowed === "forbidden_author") {
      throw new ApiError(403, "Only the authoring doctor may edit this draft", "forbidden");
    }

    const updated = await db.transaction(async (tx) => {
      const [record] = await tx
        .update(schema.clinicalRecords)
        .set({
          encounterDate: body.encounterDate ? new Date(body.encounterDate) : existing.encounterDate,
          recordType: body.recordType ?? existing.recordType,
          chiefComplaint:
            body.chiefComplaint !== undefined ? body.chiefComplaint : existing.chiefComplaint,
          historyOfPresentIllness:
            body.historyOfPresentIllness !== undefined
              ? body.historyOfPresentIllness
              : existing.historyOfPresentIllness,
          physicalExamination:
            body.physicalExamination !== undefined
              ? body.physicalExamination
              : existing.physicalExamination,
          assessment: body.assessment !== undefined ? body.assessment : existing.assessment,
          plan: body.plan !== undefined ? body.plan : existing.plan,
          updatedAt: new Date(),
        })
        .where(eq(schema.clinicalRecords.id, recordId))
        .returning();

      if (body.diagnoses !== undefined) {
        await replaceClinicalDiagnoses(tx, recordId, userId, body.diagnoses as DiagnosisInput[]);
      }

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId: existing.patientId,
        entityType: "clinical_record",
        entityId: recordId,
        action: "updated",
        oldValues: { status: existing.status },
        newValues: { status: record.status },
      });

      return record;
    });

    const diagnoses = await loadRecordDiagnoses(db, recordId);
    return c.json({ data: { record: updated, diagnoses } });
  });

  app.post("/clinical-records/:recordId/sign", zValidator("json", signSchema), async (c) => {
    const recordId = c.req.param("recordId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const existing = await getRecordOrThrow(db, recordId);
    if (existing.practiceId !== body.practiceId) {
      throw new ApiError(404, "Clinical record not found", "not_found");
    }

    const access = await assertDoctorOnlyPatientAccess(
      db,
      userId,
      body.practiceId,
      existing.patientId,
    );

    const signAllowed = canMutateClinicalDraft(
      existing.status,
      existing.doctorId,
      access.doctorProfileId,
    );
    if (signAllowed === "invalid_state") {
      throw new ApiError(400, "Only draft records can be signed", "invalid_state");
    }
    if (signAllowed === "forbidden_author") {
      throw new ApiError(403, "Only the authoring doctor may sign this record", "forbidden");
    }

    const signed = await db.transaction(async (tx) => {
      const diagnoses = await loadRecordDiagnoses(tx, recordId);
      const snapshot = recordRowToSnapshot(existing, diagnoses);

      const [record] = await tx
        .update(schema.clinicalRecords)
        .set({
          status: "signed",
          signedByUserId: userId,
          signedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.clinicalRecords.id, recordId))
        .returning();

      await tx.insert(schema.clinicalRecordVersions).values({
        clinicalRecordId: recordId,
        versionNumber: 1,
        recordSnapshot: snapshot,
        versionType: "initial",
        changedByUserId: userId,
      });

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId: existing.patientId,
        entityType: "clinical_record",
        entityId: recordId,
        action: "signed",
        newValues: { signedAt: record.signedAt?.toISOString() },
      });

      return record;
    });

    const diagnoses = await loadRecordDiagnoses(db, recordId);
    return c.json({ data: { record: signed, diagnoses } });
  });

  app.post("/clinical-records/:recordId/amendments", zValidator("json", amendSchema), async (c) => {
    const recordId = c.req.param("recordId");
    const body = c.req.valid("json");
    const db = c.get("db");
    const userId = c.get("userId");

    const existing = await getRecordOrThrow(db, recordId);
    if (existing.practiceId !== body.practiceId) {
      throw new ApiError(404, "Clinical record not found", "not_found");
    }

    await assertDoctorOnlyPatientAccess(db, userId, body.practiceId, existing.patientId);

    if (!canAmendClinicalRecord(existing.status)) {
      throw new ApiError(400, "Only signed records can be amended", "invalid_state");
    }

    const amended = await db.transaction(async (tx) => {
      const priorDiagnoses = await loadRecordDiagnoses(tx, recordId);
      const versionRows = await tx
        .select({ versionNumber: schema.clinicalRecordVersions.versionNumber })
        .from(schema.clinicalRecordVersions)
        .where(eq(schema.clinicalRecordVersions.clinicalRecordId, recordId))
        .orderBy(desc(schema.clinicalRecordVersions.versionNumber))
        .limit(1);

      const nextVersion = (versionRows[0]?.versionNumber ?? 0) + 1;

      const merged = {
        ...existing,
        encounterDate: body.encounterDate ? new Date(body.encounterDate) : existing.encounterDate,
        recordType: body.recordType ?? existing.recordType,
        chiefComplaint:
          body.chiefComplaint !== undefined ? body.chiefComplaint : existing.chiefComplaint,
        historyOfPresentIllness:
          body.historyOfPresentIllness !== undefined
            ? body.historyOfPresentIllness
            : existing.historyOfPresentIllness,
        physicalExamination:
          body.physicalExamination !== undefined
            ? body.physicalExamination
            : existing.physicalExamination,
        assessment: body.assessment !== undefined ? body.assessment : existing.assessment,
        plan: body.plan !== undefined ? body.plan : existing.plan,
      };

      const [record] = await tx
        .update(schema.clinicalRecords)
        .set({
          encounterDate: merged.encounterDate,
          recordType: merged.recordType,
          chiefComplaint: merged.chiefComplaint,
          historyOfPresentIllness: merged.historyOfPresentIllness,
          physicalExamination: merged.physicalExamination,
          assessment: merged.assessment,
          plan: merged.plan,
          status: "amended",
          updatedAt: new Date(),
        })
        .where(eq(schema.clinicalRecords.id, recordId))
        .returning();

      if (body.diagnoses !== undefined) {
        await replaceClinicalDiagnoses(tx, recordId, userId, body.diagnoses as DiagnosisInput[]);
      }

      const diagnoses = await loadRecordDiagnoses(tx, recordId);
      const snapshot = recordRowToSnapshot(record, diagnoses);

      await tx.insert(schema.clinicalRecordVersions).values({
        clinicalRecordId: recordId,
        versionNumber: nextVersion,
        recordSnapshot: snapshot,
        versionType: "amendment",
        amendmentReason: body.amendmentReason,
        changedByUserId: userId,
      });

      await writeAudit(tx, {
        actorUserId: userId,
        practiceId: body.practiceId,
        patientId: existing.patientId,
        entityType: "clinical_record",
        entityId: recordId,
        action: "amended",
        reason: body.amendmentReason,
        oldValues: recordRowToSnapshot(existing, priorDiagnoses),
        newValues: snapshot,
      });

      return record;
    });

    const diagnoses = await loadRecordDiagnoses(db, recordId);
    const versions = await db
      .select()
      .from(schema.clinicalRecordVersions)
      .where(eq(schema.clinicalRecordVersions.clinicalRecordId, recordId))
      .orderBy(schema.clinicalRecordVersions.versionNumber);

    return c.json({ data: { record: amended, diagnoses, versions } });
  });

  return app;
}