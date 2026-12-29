import { zValidator } from "@hono/zod-validator";
import { and, count, desc, eq, gte, ilike, or } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import * as schema from "../db/schema.js";
import { writeAudit } from "../lib/audit.js";
import { listEligibleApprovers } from "../lib/demographics.js";
import { ApiError } from "../lib/errors.js";
import { GENDER_VALUES } from "../lib/genders.js";
import { nextPatientNumber } from "../lib/patient-number.js";
import {
  assertCanMakePracticeChanges,
  assertPracticeAccess,
  canViewPatientInPractice,
  resolveDemographicsEditMode,
  type PracticeAccess,
} from "../lib/permissions.js";
import type { AuthBindings } from "../middleware/auth.js";
import { requireAuth } from "../middleware/auth.js";

const registerPatientSchema = z.object({
  firstName: z.string().trim().min(1).max(120),
  middleName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().min(1).max(120),
  suffix: z.string().max(32).optional(),
  gender: z.enum(GENDER_VALUES),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mobileNumber: z.string().trim().min(1).max(32),
  email: z.string().trim().email(),
  addressLine1: z.string().trim().min(1).max(200),
  cityMunicipality: z.string().max(120).optional(),
  province: z.string().max(120).optional(),
  relationshipType: z.enum(["primary", "consulting", "referred", "other"]).default("primary"),
  linkDoctorId: z.string().uuid().optional(),
});

const duplicateSearchSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

export function patientRoutes() {
  const app = new Hono<AuthBindings>();
  app.use("*", requireAuth());

  async function resolveLinkDoctor(
    db: AuthBindings["Variables"]["db"],
    access: PracticeAccess,
    linkDoctorId?: string,
  ) {
    if (linkDoctorId) {
      const doc = await db
        .select({ id: schema.doctorProfiles.id })
        .from(schema.doctorProfiles)
        .innerJoin(
          schema.practiceDoctors,
          and(
            eq(schema.practiceDoctors.doctorId, schema.doctorProfiles.id),
            eq(schema.practiceDoctors.practiceId, access.practiceId),
            eq(schema.practiceDoctors.status, "active"),
          ),
        )
        .where(eq(schema.doctorProfiles.id, linkDoctorId))
        .limit(1);
      if (!doc[0]) {
        throw new ApiError(400, "Doctor is not part of this practice", "validation");
      }
      return linkDoctorId;
    }
    if (access.doctorProfileId) return access.doctorProfileId;

    const firstDoctor = await db
      .select({ doctorId: schema.practiceDoctors.doctorId })
      .from(schema.practiceDoctors)
      .where(
        and(
          eq(schema.practiceDoctors.practiceId, access.practiceId),
          eq(schema.practiceDoctors.status, "active"),
        ),
      )
      .limit(1);
    if (!firstDoctor[0]) {
      throw new ApiError(400, "This practice has no active doctor to link the patient", "no_doctor");
    }
    return firstDoctor[0].doctorId;
  }

  app.get("/practices/:practiceId/patients", async (c) => {
    const practiceId = c.req.param("practiceId");
    const q = c.req.query("q")?.trim();
    const status = c.req.query("status")?.trim();
    const recent = c.req.query("recent") === "1";
    const limitRaw = Number.parseInt(c.req.query("limit") ?? "25", 10);
    const offsetRaw = Number.parseInt(c.req.query("offset") ?? "0", 10);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 25;
    const offset = Number.isFinite(offsetRaw) ? Math.max(offsetRaw, 0) : 0;
    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);

    let doctorFilter = access.doctorProfileId;
    const doctorIdParam = c.req.query("doctorId");
    if (doctorIdParam && access.asDoctor) {
      doctorFilter = doctorIdParam;
    }

    const filters = [
      eq(schema.doctorPatientRelationships.practiceId, practiceId),
      eq(schema.doctorPatientRelationships.status, "active"),
    ];
    if (doctorFilter) {
      filters.push(eq(schema.doctorPatientRelationships.doctorId, doctorFilter));
    }
    if (status) {
      filters.push(eq(schema.patientProfiles.patientStatus, status));
    }
    if (recent) {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      filters.push(gte(schema.patientProfiles.createdAt, since));
    }
    if (q) {
      const pattern = `%${q}%`;
      const match = or(
        ilike(schema.patientDemographicsVersions.firstName, pattern),
        ilike(schema.patientDemographicsVersions.lastName, pattern),
        ilike(schema.patientProfiles.patientNumber, pattern),
        ilike(schema.patientDemographicsVersions.mobileNumber, pattern),
      );
      if (match) filters.push(match);
    }

    const where = and(...filters);
    const directory = db
      .select({
        patientId: schema.patientProfiles.id,
        patientNumber: schema.patientProfiles.patientNumber,
        patientStatus: schema.patientProfiles.patientStatus,
        firstName: schema.patientDemographicsVersions.firstName,
        middleName: schema.patientDemographicsVersions.middleName,
        lastName: schema.patientDemographicsVersions.lastName,
        dateOfBirth: schema.patientDemographicsVersions.dateOfBirth,
        gender: schema.patientDemographicsVersions.gender,
        mobileNumber: schema.patientDemographicsVersions.mobileNumber,
        addressLine1: schema.patientDemographicsVersions.addressLine1,
        cityMunicipality: schema.patientDemographicsVersions.cityMunicipality,
        province: schema.patientDemographicsVersions.province,
        createdAt: schema.patientProfiles.createdAt,
        relationshipStatus: schema.doctorPatientRelationships.status,
      })
      .from(schema.doctorPatientRelationships)
      .innerJoin(
        schema.patientProfiles,
        eq(schema.patientProfiles.id, schema.doctorPatientRelationships.patientId),
      )
      .innerJoin(
        schema.patientDemographicsVersions,
        eq(schema.patientDemographicsVersions.id, schema.patientProfiles.currentDemographicsVersionId),
      )
      .where(where);

    const patients = await directory.orderBy(desc(schema.patientProfiles.createdAt)).limit(limit).offset(offset);
    const totalRows = await db
      .select({ total: count() })
      .from(schema.doctorPatientRelationships)
      .innerJoin(
        schema.patientProfiles,
        eq(schema.patientProfiles.id, schema.doctorPatientRelationships.patientId),
      )
      .innerJoin(
        schema.patientDemographicsVersions,
        eq(schema.patientDemographicsVersions.id, schema.patientProfiles.currentDemographicsVersionId),
      )
      .where(where);

    return c.json({
      data: {
        patients,
        total: totalRows[0]?.total ?? 0,
        limit,
        offset,
      },
    });
  });

  app.post(
    "/practices/:practiceId/patients",
    zValidator("json", registerPatientSchema),
    async (c) => {
      const practiceId = c.req.param("practiceId");
      const body = c.req.valid("json");
      const db = c.get("db");
      const userId = c.get("userId");
      const access = await assertPracticeAccess(db, userId, practiceId);
      assertCanMakePracticeChanges(access);

      const doctorId = await resolveLinkDoctor(db, access, body.linkDoctorId);

      const created = await db.transaction(async (tx) => {
        const patientNumber = await nextPatientNumber(tx, practiceId);

        const [person] = await tx
          .insert(schema.persons)
          .values({
            firstName: body.firstName,
            middleName: body.middleName,
            lastName: body.lastName,
            suffix: body.suffix,
            dateOfBirth: body.dateOfBirth,
            gender: body.gender,
          })
          .returning();

        const [patient] = await tx
          .insert(schema.patientProfiles)
          .values({
            personId: person.id,
            patientNumber,
            patientStatus: "active",
          })
          .returning();

        const [demo] = await tx
          .insert(schema.patientDemographicsVersions)
          .values({
            patientId: patient.id,
            versionNumber: 1,
            firstName: body.firstName,
            middleName: body.middleName,
            lastName: body.lastName,
            suffix: body.suffix,
            dateOfBirth: body.dateOfBirth,
            gender: body.gender,
            mobileNumber: body.mobileNumber,
            email: body.email,
            addressLine1: body.addressLine1,
            cityMunicipality: body.cityMunicipality,
            province: body.province,
            approvedByUserId: userId,
            approvedAt: new Date(),
          })
          .returning();

        await tx
          .update(schema.patientProfiles)
          .set({
            currentDemographicsVersionId: demo.id,
            updatedAt: new Date(),
          })
          .where(eq(schema.patientProfiles.id, patient.id));

        const [relationship] = await tx
          .insert(schema.doctorPatientRelationships)
          .values({
            doctorId,
            patientId: patient.id,
            practiceId,
            relationshipType: body.relationshipType,
            status: "active",
            startDate: new Date().toISOString().slice(0, 10),
            createdByUserId: userId,
          })
          .returning();

        await writeAudit(tx, {
          actorUserId: userId,
          practiceId,
          patientId: patient.id,
          entityType: "patient",
          entityId: patient.id,
          action: "created",
          newValues: { patientNumber },
        });

        return { patient, demographics: demo, relationship };
      });

      return c.json({ data: created }, 201);
    },
  );

  app.get("/patients/:patientId", async (c) => {
    const patientId = c.req.param("patientId");
    const practiceId = c.req.query("practiceId");
    if (!practiceId) {
      throw new ApiError(400, "practiceId query parameter is required", "validation");
    }

    const db = c.get("db");
    const userId = c.get("userId");
    const access = await assertPracticeAccess(db, userId, practiceId);

    const allowed = await canViewPatientInPractice(db, access, patientId);
    if (!allowed) {
      throw new ApiError(403, "You cannot access this patient in this practice", "forbidden");
    }

    const rows = await db
      .select({
        id: schema.patientProfiles.id,
        patientNumber: schema.patientProfiles.patientNumber,
        patientStatus: schema.patientProfiles.patientStatus,
        personId: schema.patientProfiles.personId,
        userId: schema.patientProfiles.userId,
        gender: schema.patientDemographicsVersions.gender,
      })
      .from(schema.patientProfiles)
      .leftJoin(
        schema.patientDemographicsVersions,
        eq(schema.patientDemographicsVersions.id, schema.patientProfiles.currentDemographicsVersionId),
      )
      .where(eq(schema.patientProfiles.id, patientId))
      .limit(1);
    const patient = rows[0];
    if (!patient) {
      throw new ApiError(404, "Patient not found", "not_found");
    }

    const demoRows = await db
      .select({
        id: schema.patientDemographicsVersions.id,
        versionNumber: schema.patientDemographicsVersions.versionNumber,
        firstName: schema.patientDemographicsVersions.firstName,
        middleName: schema.patientDemographicsVersions.middleName,
        lastName: schema.patientDemographicsVersions.lastName,
        suffix: schema.patientDemographicsVersions.suffix,
        dateOfBirth: schema.patientDemographicsVersions.dateOfBirth,
        gender: schema.patientDemographicsVersions.gender,
        mobileNumber: schema.patientDemographicsVersions.mobileNumber,
        email: schema.patientDemographicsVersions.email,
        addressLine1: schema.patientDemographicsVersions.addressLine1,
        cityMunicipality: schema.patientDemographicsVersions.cityMunicipality,
        province: schema.patientDemographicsVersions.province,
        countryCode: schema.patientDemographicsVersions.countryCode,
        approvedAt: schema.patientDemographicsVersions.approvedAt,
      })
      .from(schema.patientProfiles)
      .innerJoin(
        schema.patientDemographicsVersions,
        eq(schema.patientProfiles.currentDemographicsVersionId, schema.patientDemographicsVersions.id),
      )
      .where(eq(schema.patientProfiles.id, patientId))
      .limit(1);

    const relationships = await db
      .select({
        id: schema.doctorPatientRelationships.id,
        doctorId: schema.doctorPatientRelationships.doctorId,
        relationshipType: schema.doctorPatientRelationships.relationshipType,
        status: schema.doctorPatientRelationships.status,
        startDate: schema.doctorPatientRelationships.startDate,
        endDate: schema.doctorPatientRelationships.endDate,
      })
      .from(schema.doctorPatientRelationships)
      .where(
        and(
          eq(schema.doctorPatientRelationships.patientId, patientId),
          eq(schema.doctorPatientRelationships.practiceId, practiceId),
        ),
      );

    const demographicsEditMode = await resolveDemographicsEditMode(db, access, patientId);
    const demographicsApprovers =
      demographicsEditMode === "draft" ? await listEligibleApprovers(db, practiceId, patientId) : [];

    return c.json({
      data: {
        patient,
        demographics: demoRows[0] ?? null,
        relationships,
        demographicsEditMode,
        demographicsApprovers,
      },
    });
  });

  app.get(
    "/practices/:practiceId/patients/duplicate-candidates",
    zValidator("query", duplicateSearchSchema),
    async (c) => {
      const practiceId = c.req.param("practiceId");
      const query = c.req.valid("query");
      const db = c.get("db");
      const userId = c.get("userId");
      await assertPracticeAccess(db, userId, practiceId);

      if (!query.firstName && !query.lastName && !query.dateOfBirth) {
        return c.json({ data: { candidates: [] } });
      }

      const conditions = [];
      if (query.firstName) {
        conditions.push(ilike(schema.patientDemographicsVersions.firstName, query.firstName));
      }
      if (query.lastName) {
        conditions.push(ilike(schema.patientDemographicsVersions.lastName, query.lastName));
      }
      if (query.dateOfBirth) {
        conditions.push(eq(schema.patientDemographicsVersions.dateOfBirth, query.dateOfBirth));
      }

      const candidates = await db
        .select({
          patientId: schema.patientProfiles.id,
          patientNumber: schema.patientProfiles.patientNumber,
          firstName: schema.patientDemographicsVersions.firstName,
          lastName: schema.patientDemographicsVersions.lastName,
          dateOfBirth: schema.patientDemographicsVersions.dateOfBirth,
        })
        .from(schema.patientProfiles)
        .innerJoin(
          schema.patientDemographicsVersions,
          eq(schema.patientDemographicsVersions.id, schema.patientProfiles.currentDemographicsVersionId),
        )
        .where(and(...conditions))
        .limit(20);

      return c.json({ data: { candidates } });
    },
  );

  return app;
}