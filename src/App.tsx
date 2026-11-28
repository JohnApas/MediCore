import { LandingPage } from "@/app/landing/LandingPage";
import { AppProviders } from "@/components/providers/app-providers";

export function App() {
  return (
    <AppProviders>
      <LandingPage />
    </AppProviders>
  );
}