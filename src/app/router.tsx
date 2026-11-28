import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "@/app/landing/LandingPage";
import { AcceptInvitePage } from "@/app/auth/AcceptInvitePage";
import { StaffInvitationsPage } from "@/app/auth/StaffInvitationsPage";
import { LoginPage } from "@/app/auth/LoginPage";
import { RegisterPage } from "@/app/auth/RegisterPage";
import { AppShell } from "@/app/shell/AppShell";
import { RequireAuth } from "@/app/shell/RequireAuth";
import { PracticeListPage } from "@/app/practices/PracticeListPage";
import { PracticeNewPage } from "@/app/practices/PracticeNewPage";
import { PracticeSettingsPage } from "@/app/practices/PracticeSettingsPage";
import { PracticeStaffPage } from "@/app/practices/PracticeStaffPage";
import { PatientListPage } from "@/app/patients/PatientListPage";
import { PatientNewPage } from "@/app/patients/PatientNewPage";
import { PatientDetailPage } from "@/app/patients/PatientDetailPage";
import { AccountSettingsPage } from "@/app/settings/AccountSettingsPage";
import { DemographicApprovalReviewPage } from "@/app/approvals/DemographicApprovalReviewPage";
import { DemographicApprovalsInboxPage } from "@/app/approvals/DemographicApprovalsInboxPage";
import { Icd10DetailPage } from "@/app/icd10/Icd10DetailPage";
import { Icd10NewPage } from "@/app/icd10/Icd10NewPage";
import { Icd10SearchPage } from "@/app/icd10/Icd10SearchPage";
import { PatientDemographicsEditPage } from "@/app/patients/PatientDemographicsEditPage";
import { PatientLinkDoctorPage } from "@/app/patients/PatientLinkDoctorPage";
import { PatientMedicalHistoryPage } from "@/app/patients/PatientMedicalHistoryPage";
import { ClinicalRecordsListPage } from "@/app/clinical-records/ClinicalRecordsListPage";
import { ClinicalRecordDetailPage } from "@/app/clinical-records/ClinicalRecordDetailPage";
import { AuditLogsPage } from "@/app/audit/AuditLogsPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/app/invite/accept"
          element={
            <RequireAuth>
              <AcceptInvitePage />
            </RequireAuth>
          }
        />

        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/app/practices" replace />} />
          <Route path="practices" element={<PracticeListPage />} />
          <Route path="invitations" element={<StaffInvitationsPage />} />
          <Route path="practices/new" element={<PracticeNewPage />} />
          <Route path="practices/:practiceId/staff" element={<PracticeStaffPage />} />
          <Route path="practices/:practiceId/settings" element={<PracticeSettingsPage />} />
          <Route path="patients" element={<PatientListPage />} />
          <Route path="patients/new" element={<PatientNewPage />} />
          <Route path="patients/:patientId" element={<PatientDetailPage />} />
          <Route path="patients/:patientId/demographics/edit" element={<PatientDemographicsEditPage />} />
          <Route path="patients/:patientId/link-doctor" element={<PatientLinkDoctorPage />} />
          <Route path="patients/:patientId/medical-history" element={<PatientMedicalHistoryPage />} />
          <Route path="patients/:patientId/clinical-records" element={<ClinicalRecordsListPage />} />
          <Route path="patients/:patientId/clinical-records/new" element={<ClinicalRecordDetailPage />} />
          <Route path="clinical-records/:recordId" element={<ClinicalRecordDetailPage />} />
          <Route path="approvals/demographics" element={<DemographicApprovalsInboxPage />} />
          <Route path="approvals/demographics/:requestId" element={<DemographicApprovalReviewPage />} />
          <Route path="icd10" element={<Icd10SearchPage />} />
          <Route path="icd10/new" element={<Icd10NewPage />} />
          <Route path="icd10/:codeId" element={<Icd10DetailPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
          <Route path="settings" element={<AccountSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}