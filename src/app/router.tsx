import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "@/app/landing/LandingPage";
import { AcceptInvitePage } from "@/app/auth/AcceptInvitePage";
import { LoginPage } from "@/app/auth/LoginPage";
import { RegisterPage } from "@/app/auth/RegisterPage";
import { AppShell } from "@/app/shell/AppShell";
import { RequireAuth } from "@/app/shell/RequireAuth";
import { PracticeListPage } from "@/app/practices/PracticeListPage";
import { PracticeStaffPage } from "@/app/practices/PracticeStaffPage";
import { PatientListPage } from "@/app/patients/PatientListPage";
import { PatientDetailPage } from "@/app/patients/PatientDetailPage";
import { AccountSettingsPage } from "@/app/settings/AccountSettingsPage";
import { AccountPracticesLayout } from "@/app/settings/AccountPracticesLayout";
import { InvitationsRedirect } from "@/app/auth/InvitationsRedirect";
import { DemographicApprovalReviewPage } from "@/app/approvals/DemographicApprovalReviewPage";
import { DemographicApprovalsInboxPage } from "@/app/approvals/DemographicApprovalsInboxPage";
import { Icd10DetailPage } from "@/app/icd10/Icd10DetailPage";
import { Icd10SearchPage } from "@/app/icd10/Icd10SearchPage";
import { PatientDemographicsEditPage } from "@/app/patients/PatientDemographicsEditPage";
import { PatientLinkDoctorPage } from "@/app/patients/PatientLinkDoctorPage";
import { ClinicalRecordsListPage } from "@/app/clinical-records/ClinicalRecordsListPage";
import { ClinicalRecordDetailPage } from "@/app/clinical-records/ClinicalRecordDetailPage";
import { AuditLogsPage } from "@/app/audit/AuditLogsPage";
import { PatientDashboardPage } from "@/app/patient-portal/PatientDashboardPage";
import { PatientAppointmentsPage } from "@/app/patient-portal/PatientAppointmentsPage";
import { PatientResultsPage } from "@/app/patient-portal/PatientResultsPage";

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
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="invitations" element={<InvitationsRedirect />} />
          <Route path="practices/new" element={<Navigate to="/app/practices" replace />} />
          <Route path="practices/:practiceId/staff" element={<PracticeStaffPage />} />
          <Route path="practices/:practiceId/settings" element={<Navigate to="/app/practices" replace />} />
          <Route path="settings" element={<Navigate to="/app/account" replace />} />
          <Route element={<AccountPracticesLayout />}>
            <Route path="practices" element={<PracticeListPage />} />
            <Route path="account" element={<AccountSettingsPage />} />
          </Route>
          <Route path="patients" element={<PatientListPage />} />
          <Route path="patients/new" element={<Navigate to="/app/patients" replace />} />
          <Route path="patients/:patientId" element={<PatientDetailPage />} />
          <Route path="patients/:patientId/demographics/edit" element={<PatientDemographicsEditPage />} />
          <Route path="patients/:patientId/link-doctor" element={<PatientLinkDoctorPage />} />
          {/* Medical history is now a modal on PatientDetailPage */}
          <Route path="patients/:patientId/clinical-records" element={<ClinicalRecordsListPage />} />
          <Route path="patients/:patientId/clinical-records/new" element={<ClinicalRecordDetailPage />} />
          <Route path="clinical-records/:recordId" element={<ClinicalRecordDetailPage />} />
          <Route path="approvals/demographics" element={<DemographicApprovalsInboxPage />} />
          <Route path="approvals/demographics/:requestId" element={<DemographicApprovalReviewPage />} />
          <Route path="icd10" element={<Icd10SearchPage />} />
          <Route path="icd10/new" element={<Navigate to="/app/icd10" replace />} />
          <Route path="icd10/:codeId" element={<Icd10DetailPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
          <Route path="dashboard" element={<PatientDashboardPage />} />
          <Route path="appointments" element={<PatientAppointmentsPage />} />
          <Route path="results" element={<PatientResultsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}