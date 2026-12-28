CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"practice_id" uuid,
	"patient_id" uuid,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" uuid NOT NULL,
	"action" varchar(64) NOT NULL,
	"old_values" jsonb,
	"new_values" jsonb,
	"reason" text,
	"request_id" uuid,
	"ip_address" varchar(64),
	"user_agent" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clinical_diagnoses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinical_record_id" uuid,
	"icd10_code_id" uuid,
	"code_snapshot" varchar(32) NOT NULL,
	"description_snapshot" text NOT NULL,
	"diagnosis_type" varchar(32) NOT NULL,
	"notes" text,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clinical_record_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clinical_record_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"record_snapshot" jsonb NOT NULL,
	"version_type" varchar(32) NOT NULL,
	"amendment_reason" text,
	"changed_by_user_id" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clinical_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"practice_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"encounter_date" timestamp with time zone NOT NULL,
	"record_type" varchar(32) NOT NULL,
	"chief_complaint" text,
	"history_of_present_illness" text,
	"physical_examination" text,
	"assessment" text,
	"plan" text,
	"status" varchar(32) DEFAULT 'draft' NOT NULL,
	"signed_by_user_id" uuid,
	"signed_at" timestamp with time zone,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doctor_patient_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"doctor_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"practice_id" uuid NOT NULL,
	"relationship_type" varchar(32) DEFAULT 'primary' NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doctor_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"license_number" varchar(64) NOT NULL,
	"professional_title" varchar(64),
	"profile_status" varchar(32) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "icd10_change_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"icd10_code_id" uuid NOT NULL,
	"action" varchar(32) NOT NULL,
	"old_values" jsonb,
	"new_values" jsonb,
	"changed_by_user_id" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reason" text,
	"request_id" uuid
);
--> statement-breakpoint
CREATE TABLE "icd10_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(32) NOT NULL,
	"description" text NOT NULL,
	"category_code" varchar(32),
	"parent_id" uuid,
	"source" varchar(64) DEFAULT 'local' NOT NULL,
	"source_version" varchar(64),
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"is_custom" boolean DEFAULT true NOT NULL,
	"created_by_user_id" uuid,
	"updated_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "patient_demographic_change_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"change_request_id" uuid NOT NULL,
	"field_name" varchar(64) NOT NULL,
	"old_value" jsonb,
	"new_value" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_demographic_change_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"practice_id" uuid NOT NULL,
	"submitted_by_user_id" uuid NOT NULL,
	"assigned_approver_doctor_id" uuid NOT NULL,
	"base_demographics_version_id" uuid NOT NULL,
	"status" varchar(32) DEFAULT 'draft' NOT NULL,
	"proposed_values" jsonb NOT NULL,
	"change_summary" text,
	"submitted_at" timestamp with time zone,
	"reviewed_by_user_id" uuid,
	"reviewed_at" timestamp with time zone,
	"decision_reason" text,
	"resulting_version_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_demographics_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"first_name" varchar(120) NOT NULL,
	"middle_name" varchar(120),
	"last_name" varchar(120) NOT NULL,
	"suffix" varchar(32),
	"date_of_birth" date,
	"mobile_number" varchar(32),
	"email" varchar(320),
	"address_line_1" varchar(200),
	"city_municipality" varchar(120),
	"province" varchar(120),
	"country_code" varchar(2) DEFAULT 'PH' NOT NULL,
	"approved_by_user_id" uuid,
	"approved_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_medical_histories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"practice_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"history_type" varchar(32) NOT NULL,
	"content" jsonb NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"recorded_by_user_id" uuid NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_medical_history_change_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medical_history_id" uuid NOT NULL,
	"action" varchar(32) NOT NULL,
	"old_values" jsonb,
	"new_values" jsonb,
	"changed_by_user_id" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reason" text
);
--> statement-breakpoint
CREATE TABLE "patient_number_sequences" (
	"practice_id" uuid PRIMARY KEY NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patient_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"user_id" uuid,
	"patient_number" varchar(64) NOT NULL,
	"current_demographics_version_id" uuid,
	"patient_status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"first_name" varchar(120) NOT NULL,
	"middle_name" varchar(120),
	"last_name" varchar(120) NOT NULL,
	"suffix" varchar(32),
	"date_of_birth" date,
	"gender" varchar(32),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_doctors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"practice_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"membership_role" varchar(32) NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"practice_id" uuid NOT NULL,
	"email" varchar(320) NOT NULL,
	"intended_roles" text[] NOT NULL,
	"token_hash" text NOT NULL,
	"invited_by_user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_staff_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"practice_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"roles" text[] NOT NULL,
	"status" varchar(32) DEFAULT 'invited' NOT NULL,
	"invited_by_user_id" uuid,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"owner_doctor_id" uuid NOT NULL,
	"timezone" varchar(64) DEFAULT 'Asia/Manila' NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"email" varchar(320) NOT NULL,
	"password_hash" text,
	"account_type" varchar(32) DEFAULT 'staff' NOT NULL,
	"account_status" varchar(32) DEFAULT 'active' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_diagnoses" ADD CONSTRAINT "clinical_diagnoses_clinical_record_id_clinical_records_id_fk" FOREIGN KEY ("clinical_record_id") REFERENCES "public"."clinical_records"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_diagnoses" ADD CONSTRAINT "clinical_diagnoses_icd10_code_id_icd10_codes_id_fk" FOREIGN KEY ("icd10_code_id") REFERENCES "public"."icd10_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_diagnoses" ADD CONSTRAINT "clinical_diagnoses_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_record_versions" ADD CONSTRAINT "clinical_record_versions_changed_by_user_id_users_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_record_versions" ADD CONSTRAINT "clinical_record_versions_clinical_record_id_fk" FOREIGN KEY ("clinical_record_id") REFERENCES "public"."clinical_records"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_records" ADD CONSTRAINT "clinical_records_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_records" ADD CONSTRAINT "clinical_records_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_records" ADD CONSTRAINT "clinical_records_doctor_id_doctor_profiles_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctor_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_records" ADD CONSTRAINT "clinical_records_signed_by_user_id_users_id_fk" FOREIGN KEY ("signed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_records" ADD CONSTRAINT "clinical_records_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctor_patient_relationships" ADD CONSTRAINT "doctor_patient_relationships_doctor_id_doctor_profiles_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctor_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctor_patient_relationships" ADD CONSTRAINT "doctor_patient_relationships_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctor_patient_relationships" ADD CONSTRAINT "doctor_patient_relationships_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctor_patient_relationships" ADD CONSTRAINT "doctor_patient_relationships_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "icd10_change_logs" ADD CONSTRAINT "icd10_change_logs_icd10_code_id_icd10_codes_id_fk" FOREIGN KEY ("icd10_code_id") REFERENCES "public"."icd10_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "icd10_change_logs" ADD CONSTRAINT "icd10_change_logs_changed_by_user_id_users_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "icd10_codes" ADD CONSTRAINT "icd10_codes_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "icd10_codes" ADD CONSTRAINT "icd10_codes_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_items" ADD CONSTRAINT "demo_change_items_change_request_id_fk" FOREIGN KEY ("change_request_id") REFERENCES "public"."patient_demographic_change_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "patient_demographic_change_requests_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "demo_change_requests_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "demo_change_requests_submitted_by_user_id_fk" FOREIGN KEY ("submitted_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "demo_change_requests_assigned_approver_doctor_id_fk" FOREIGN KEY ("assigned_approver_doctor_id") REFERENCES "public"."doctor_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "demo_change_requests_base_demographics_version_id_fk" FOREIGN KEY ("base_demographics_version_id") REFERENCES "public"."patient_demographics_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "demo_change_requests_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographic_change_requests" ADD CONSTRAINT "demo_change_requests_resulting_version_id_fk" FOREIGN KEY ("resulting_version_id") REFERENCES "public"."patient_demographics_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographics_versions" ADD CONSTRAINT "patient_demographics_versions_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_demographics_versions" ADD CONSTRAINT "patient_demographics_versions_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_histories" ADD CONSTRAINT "patient_medical_histories_patient_id_patient_profiles_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patient_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_histories" ADD CONSTRAINT "patient_medical_histories_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_histories" ADD CONSTRAINT "patient_medical_histories_doctor_id_doctor_profiles_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctor_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_histories" ADD CONSTRAINT "patient_medical_histories_recorded_by_user_id_users_id_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_history_change_logs" ADD CONSTRAINT "med_hist_change_logs_medical_history_id_fk" FOREIGN KEY ("medical_history_id") REFERENCES "public"."patient_medical_histories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_medical_history_change_logs" ADD CONSTRAINT "med_hist_change_logs_changed_by_user_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_number_sequences" ADD CONSTRAINT "patient_number_sequences_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_profiles" ADD CONSTRAINT "patient_profiles_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_profiles" ADD CONSTRAINT "patient_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_doctors" ADD CONSTRAINT "practice_doctors_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_doctors" ADD CONSTRAINT "practice_doctors_doctor_id_doctor_profiles_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."doctor_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_invitations" ADD CONSTRAINT "practice_invitations_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_invitations" ADD CONSTRAINT "practice_invitations_invited_by_user_id_users_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_staff_memberships" ADD CONSTRAINT "practice_staff_memberships_practice_id_practices_id_fk" FOREIGN KEY ("practice_id") REFERENCES "public"."practices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_staff_memberships" ADD CONSTRAINT "practice_staff_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_staff_memberships" ADD CONSTRAINT "practice_staff_memberships_invited_by_user_id_users_id_fk" FOREIGN KEY ("invited_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practices" ADD CONSTRAINT "practices_owner_doctor_id_doctor_profiles_id_fk" FOREIGN KEY ("owner_doctor_id") REFERENCES "public"."doctor_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_practice_occurred_idx" ON "audit_logs" USING btree ("practice_id","occurred_at","id");--> statement-breakpoint
CREATE INDEX "audit_actor_occurred_idx" ON "audit_logs" USING btree ("actor_user_id","occurred_at","id");--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "clinical_diagnoses_record_idx" ON "clinical_diagnoses" USING btree ("clinical_record_id");--> statement-breakpoint
CREATE UNIQUE INDEX "clinical_record_versions_unique" ON "clinical_record_versions" USING btree ("clinical_record_id","version_number");--> statement-breakpoint
CREATE INDEX "clinical_record_versions_record_idx" ON "clinical_record_versions" USING btree ("clinical_record_id");--> statement-breakpoint
CREATE INDEX "clinical_records_patient_practice_idx" ON "clinical_records" USING btree ("patient_id","practice_id");--> statement-breakpoint
CREATE INDEX "clinical_records_status_idx" ON "clinical_records" USING btree ("status");--> statement-breakpoint
CREATE INDEX "doctor_patient_doctor_idx" ON "doctor_patient_relationships" USING btree ("doctor_id");--> statement-breakpoint
CREATE INDEX "doctor_patient_patient_idx" ON "doctor_patient_relationships" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "doctor_patient_practice_idx" ON "doctor_patient_relationships" USING btree ("practice_id");--> statement-breakpoint
CREATE UNIQUE INDEX "doctor_profiles_user_unique" ON "doctor_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "icd10_change_code_idx" ON "icd10_change_logs" USING btree ("icd10_code_id");--> statement-breakpoint
CREATE UNIQUE INDEX "icd10_source_version_code" ON "icd10_codes" USING btree ("source","source_version","code");--> statement-breakpoint
CREATE INDEX "icd10_code_idx" ON "icd10_codes" USING btree ("code");--> statement-breakpoint
CREATE INDEX "icd10_status_idx" ON "icd10_codes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "demo_change_items_request_idx" ON "patient_demographic_change_items" USING btree ("change_request_id");--> statement-breakpoint
CREATE INDEX "demo_change_patient_idx" ON "patient_demographic_change_requests" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "demo_change_practice_status_idx" ON "patient_demographic_change_requests" USING btree ("practice_id","status");--> statement-breakpoint
CREATE INDEX "demo_change_approver_idx" ON "patient_demographic_change_requests" USING btree ("assigned_approver_doctor_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_demographics_version_unique" ON "patient_demographics_versions" USING btree ("patient_id","version_number");--> statement-breakpoint
CREATE INDEX "patient_demographics_patient_idx" ON "patient_demographics_versions" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "med_hist_patient_practice_idx" ON "patient_medical_histories" USING btree ("patient_id","practice_id");--> statement-breakpoint
CREATE INDEX "med_hist_type_status_idx" ON "patient_medical_histories" USING btree ("history_type","status");--> statement-breakpoint
CREATE INDEX "med_hist_change_item_idx" ON "patient_medical_history_change_logs" USING btree ("medical_history_id");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_profiles_patient_number_unique" ON "patient_profiles" USING btree ("patient_number");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_profiles_person_unique" ON "patient_profiles" USING btree ("person_id");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_doctors_unique" ON "practice_doctors" USING btree ("practice_id","doctor_id");--> statement-breakpoint
CREATE INDEX "practice_invitations_email_created_idx" ON "practice_invitations" USING btree ("email","created_at","id");--> statement-breakpoint
CREATE INDEX "practice_invitations_practice_created_idx" ON "practice_invitations" USING btree ("practice_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_staff_unique" ON "practice_staff_memberships" USING btree ("practice_id","user_id");--> statement-breakpoint
CREATE INDEX "practice_staff_practice_created_idx" ON "practice_staff_memberships" USING btree ("practice_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_person_unique" ON "users" USING btree ("person_id");