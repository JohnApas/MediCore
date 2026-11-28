import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "@/app/landing/LandingPage";
import { AcceptInvitePage } from "@/app/auth/AcceptInvitePage";
import { LoginPage } from "@/app/auth/LoginPage";
import { RegisterPage } from "@/app/auth/RegisterPage";
import { AppShell } from "@/app/shell/AppShell";
import { RequireAuth } from "@/app/shell/RequireAuth";
import { PracticeListPage } from "@/app/practices/PracticeListPage";
import { PracticeNewPage } from "@/app/practices/PracticeNewPage";
import { PracticeStaffPage } from "@/app/practices/PracticeStaffPage";
import { PatientListPage } from "@/app/patients/PatientListPage";
import { PatientNewPage } from "@/app/patients/PatientNewPage";
import { PatientDetailPage } from "@/app/patients/PatientDetailPage";
import { AccountSettingsPage } from "@/app/settings/AccountSettingsPage";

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
          <Route path="practices/new" element={<PracticeNewPage />} />
          <Route path="practices/:practiceId/staff" element={<PracticeStaffPage />} />
          <Route path="patients" element={<PatientListPage />} />
          <Route path="patients/new" element={<PatientNewPage />} />
          <Route path="patients/:patientId" element={<PatientDetailPage />} />
          <Route path="settings" element={<AccountSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}