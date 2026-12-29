import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const persons = pgTable("persons", {
  id: uuid("id").primaryKey().defaultRandom(),
  firstName: varchar("first_name", { length: 120 }).notNull(),
  middleName: varchar("middle_name", { length: 120 }),
  lastName: varchar("last_name", { length: 120 }).notNull(),
  suffix: varchar("suffix", { length: 32 }),
  dateOfBirth: date("date_of_birth"),
  gender: varchar("gender", { length: 32 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => persons.id),
    email: varchar("email", { length: 320 }).notNull(),
    passwordHash: text("password_hash"),
    accountType: varchar("account_type", { length: 32 }).notNull().default("staff"),
    licenseNumber: varchar("license_number", { length: 64 }),
    profilePhotoPath: varchar("profile_photo_path", { length: 255 }),
    accountStatus: varchar("account_status", { length: 32 }).notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email), uniqueIndex("users_person_unique").on(t.personId)],
);

export const doctorProfiles = pgTable(
  "doctor_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    licenseNumber: varchar("license_number", { length: 64 }).notNull(),
    professionalTitle: varchar("professional_title", { length: 64 }),
    profileStatus: varchar("profile_status", { length: 32 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("doctor_profiles_user_unique").on(t.userId)],
);

export const patientProfiles = pgTable(
  "patient_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id")
      .notNull()
      .references(() => persons.id),
    userId: uuid("user_id").references(() => users.id),
    patientNumber: varchar("patient_number", { length: 64 }).notNull(),
    currentDemographicsVersionId: uuid("current_demographics_version_id"),
    patientStatus: varchar("patient_status", { length: 32 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("patient_profiles_patient_number_unique").on(t.patientNumber),
    uniqueIndex("patient_profiles_person_unique").on(t.personId),
  ],
);

export const practices = pgTable("practices", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 200 }).notNull(),
  ownerDoctorId: uuid("owner_doctor_id")
    .notNull()
    .references(() => doctorProfiles.id),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Manila"),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const practiceDoctors = pgTable(
  "practice_doctors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorProfiles.id),
    membershipRole: varchar("membership_role", { length: 32 }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("practice_doctors_unique").on(t.practiceId, t.doctorId)],
);

export const practiceStaffMemberships = pgTable(
  "practice_staff_memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    roles: text("roles").array().notNull(),
    status: varchar("status", { length: 32 }).notNull().default("invited"),
    invitedByUserId: uuid("invited_by_user_id").references(() => users.id),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("practice_staff_unique").on(t.practiceId, t.userId),
    index("practice_staff_practice_created_idx").on(t.practiceId, t.createdAt, t.id),
  ],
);

export const practiceInvitations = pgTable(
  "practice_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    email: varchar("email", { length: 320 }).notNull(),
    intendedRoles: text("intended_roles").array().notNull(),
    tokenHash: text("token_hash").notNull(),
    invitedByUserId: uuid("invited_by_user_id")
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("practice_invitations_email_created_idx").on(t.email, t.createdAt, t.id),
    index("practice_invitations_practice_created_idx").on(t.practiceId, t.createdAt, t.id),
  ],
);

export const patientDemographicsVersions = pgTable(
  "patient_demographics_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patientProfiles.id),
    versionNumber: integer("version_number").notNull(),
    firstName: varchar("first_name", { length: 120 }).notNull(),
    middleName: varchar("middle_name", { length: 120 }),
    lastName: varchar("last_name", { length: 120 }).notNull(),
    suffix: varchar("suffix", { length: 32 }),
    dateOfBirth: date("date_of_birth"),
    gender: varchar("gender", { length: 32 }),
    mobileNumber: varchar("mobile_number", { length: 32 }),
    email: varchar("email", { length: 320 }),
    addressLine1: varchar("address_line_1", { length: 200 }),
    cityMunicipality: varchar("city_municipality", { length: 120 }),
    province: varchar("province", { length: 120 }),
    countryCode: varchar("country_code", { length: 2 }).notNull().default("PH"),
    approvedByUserId: uuid("approved_by_user_id").references(() => users.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("patient_demographics_version_unique").on(t.patientId, t.versionNumber),
    index("patient_demographics_patient_idx").on(t.patientId),
  ],
);

export const doctorPatientRelationships = pgTable(
  "doctor_patient_relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorProfiles.id),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patientProfiles.id),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    relationshipType: varchar("relationship_type", { length: 32 }).notNull().default("primary"),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("doctor_patient_doctor_idx").on(t.doctorId),
    index("doctor_patient_patient_idx").on(t.patientId),
    index("doctor_patient_practice_idx").on(t.practiceId),
  ],
);

export const patientNumberSequences = pgTable(
  "patient_number_sequences",
  {
    practiceId: uuid("practice_id")
      .primaryKey()
      .references(() => practices.id),
    lastValue: integer("last_value").notNull().default(0),
  },
);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const patientDemographicChangeRequests = pgTable(
  "patient_demographic_change_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id").notNull(),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    submittedByUserId: uuid("submitted_by_user_id").notNull(),
    assignedApproverDoctorId: uuid("assigned_approver_doctor_id").notNull(),
    baseDemographicsVersionId: uuid("base_demographics_version_id").notNull(),
    status: varchar("status", { length: 32 }).notNull().default("draft"),
    proposedValues: jsonb("proposed_values").notNull(),
    changeSummary: text("change_summary"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    reviewedByUserId: uuid("reviewed_by_user_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    decisionReason: text("decision_reason"),
    resultingVersionId: uuid("resulting_version_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Explicit FK names: generated ones exceed Postgres's 63-character identifier limit.
  (t) => [
    index("demo_change_patient_idx").on(t.patientId),
    index("demo_change_practice_status_idx").on(t.practiceId, t.status),
    index("demo_change_approver_idx").on(t.assignedApproverDoctorId, t.status),
    foreignKey({
      name: "demo_change_requests_patient_id_fk",
      columns: [t.patientId],
      foreignColumns: [patientProfiles.id],
    }),
    foreignKey({
      name: "demo_change_requests_submitted_by_user_id_fk",
      columns: [t.submittedByUserId],
      foreignColumns: [users.id],
    }),
    foreignKey({
      name: "demo_change_requests_assigned_approver_doctor_id_fk",
      columns: [t.assignedApproverDoctorId],
      foreignColumns: [doctorProfiles.id],
    }),
    foreignKey({
      name: "demo_change_requests_base_demographics_version_id_fk",
      columns: [t.baseDemographicsVersionId],
      foreignColumns: [patientDemographicsVersions.id],
    }),
    foreignKey({
      name: "demo_change_requests_reviewed_by_user_id_fk",
      columns: [t.reviewedByUserId],
      foreignColumns: [users.id],
    }),
    foreignKey({
      name: "demo_change_requests_resulting_version_id_fk",
      columns: [t.resultingVersionId],
      foreignColumns: [patientDemographicsVersions.id],
    }),
  ],
);

export const patientDemographicChangeItems = pgTable(
  "patient_demographic_change_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    changeRequestId: uuid("change_request_id").notNull(),
    fieldName: varchar("field_name", { length: 64 }).notNull(),
    oldValue: jsonb("old_value"),
    newValue: jsonb("new_value"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("demo_change_items_request_idx").on(t.changeRequestId),
    foreignKey({
      name: "demo_change_items_change_request_id_fk",
      columns: [t.changeRequestId],
      foreignColumns: [patientDemographicChangeRequests.id],
    }),
  ],
);

export const icd10Codes = pgTable(
  "icd10_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: varchar("code", { length: 32 }).notNull(),
    description: text("description").notNull(),
    categoryCode: varchar("category_code", { length: 32 }),
    parentId: uuid("parent_id"),
    source: varchar("source", { length: 64 }).notNull().default("local"),
    sourceVersion: varchar("source_version", { length: 64 }),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    isCustom: boolean("is_custom").notNull().default(true),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    updatedByUserId: uuid("updated_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("icd10_source_version_code").on(t.source, t.sourceVersion, t.code),
    index("icd10_code_idx").on(t.code),
    index("icd10_status_idx").on(t.status),
  ],
);

export const icd10ChangeLogs = pgTable(
  "icd10_change_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    icd10CodeId: uuid("icd10_code_id")
      .notNull()
      .references(() => icd10Codes.id),
    action: varchar("action", { length: 32 }).notNull(),
    oldValues: jsonb("old_values"),
    newValues: jsonb("new_values"),
    changedByUserId: uuid("changed_by_user_id")
      .notNull()
      .references(() => users.id),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
    reason: text("reason"),
    requestId: uuid("request_id"),
  },
  (t) => [index("icd10_change_code_idx").on(t.icd10CodeId)],
);

export const patientMedicalHistories = pgTable(
  "patient_medical_histories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patientProfiles.id),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorProfiles.id),
    historyType: varchar("history_type", { length: 32 }).notNull(),
    content: jsonb("content").notNull(),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    recordedByUserId: uuid("recorded_by_user_id")
      .notNull()
      .references(() => users.id),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("med_hist_patient_practice_idx").on(t.patientId, t.practiceId),
    index("med_hist_type_status_idx").on(t.historyType, t.status),
  ],
);

export const patientMedicalHistoryChangeLogs = pgTable(
  "patient_medical_history_change_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicalHistoryId: uuid("medical_history_id").notNull(),
    action: varchar("action", { length: 32 }).notNull(),
    oldValues: jsonb("old_values"),
    newValues: jsonb("new_values"),
    changedByUserId: uuid("changed_by_user_id").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
    reason: text("reason"),
  },
  (t) => [
    index("med_hist_change_item_idx").on(t.medicalHistoryId),
    foreignKey({
      name: "med_hist_change_logs_medical_history_id_fk",
      columns: [t.medicalHistoryId],
      foreignColumns: [patientMedicalHistories.id],
    }),
    foreignKey({
      name: "med_hist_change_logs_changed_by_user_id_fk",
      columns: [t.changedByUserId],
      foreignColumns: [users.id],
    }),
  ],
);

export const clinicalRecords = pgTable(
  "clinical_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patientProfiles.id),
    practiceId: uuid("practice_id")
      .notNull()
      .references(() => practices.id),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorProfiles.id),
    encounterDate: timestamp("encounter_date", { withTimezone: true }).notNull(),
    recordType: varchar("record_type", { length: 32 }).notNull(),
    chiefComplaint: text("chief_complaint"),
    historyOfPresentIllness: text("history_of_present_illness"),
    physicalExamination: text("physical_examination"),
    assessment: text("assessment"),
    plan: text("plan"),
    status: varchar("status", { length: 32 }).notNull().default("draft"),
    signedByUserId: uuid("signed_by_user_id").references(() => users.id),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("clinical_records_patient_practice_idx").on(t.patientId, t.practiceId),
    index("clinical_records_status_idx").on(t.status),
  ],
);

export const clinicalRecordVersions = pgTable(
  "clinical_record_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicalRecordId: uuid("clinical_record_id").notNull(),
    versionNumber: integer("version_number").notNull(),
    recordSnapshot: jsonb("record_snapshot").notNull(),
    versionType: varchar("version_type", { length: 32 }).notNull(),
    amendmentReason: text("amendment_reason"),
    changedByUserId: uuid("changed_by_user_id")
      .notNull()
      .references(() => users.id),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("clinical_record_versions_unique").on(t.clinicalRecordId, t.versionNumber),
    index("clinical_record_versions_record_idx").on(t.clinicalRecordId),
    foreignKey({
      name: "clinical_record_versions_clinical_record_id_fk",
      columns: [t.clinicalRecordId],
      foreignColumns: [clinicalRecords.id],
    }),
  ],
);

export const clinicalDiagnoses = pgTable(
  "clinical_diagnoses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicalRecordId: uuid("clinical_record_id").references(() => clinicalRecords.id),
    icd10CodeId: uuid("icd10_code_id").references(() => icd10Codes.id),
    codeSnapshot: varchar("code_snapshot", { length: 32 }).notNull(),
    descriptionSnapshot: text("description_snapshot").notNull(),
    diagnosisType: varchar("diagnosis_type", { length: 32 }).notNull(),
    notes: text("notes"),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("clinical_diagnoses_record_idx").on(t.clinicalRecordId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    practiceId: uuid("practice_id").references(() => practices.id),
    patientId: uuid("patient_id").references(() => patientProfiles.id),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    oldValues: jsonb("old_values"),
    newValues: jsonb("new_values"),
    reason: text("reason"),
    requestId: uuid("request_id"),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_practice_occurred_idx").on(t.practiceId, t.occurredAt, t.id),
    index("audit_actor_occurred_idx").on(t.actorUserId, t.occurredAt, t.id),
    index("audit_entity_idx").on(t.entityType, t.entityId),
  ],
);