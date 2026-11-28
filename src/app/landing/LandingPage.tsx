import { LandingFeaturesBar } from "@/components/organisms/landing/landing-features-bar";
import { LandingFooter } from "@/components/organisms/landing/landing-footer";
import { LandingHero } from "@/components/organisms/landing/landing-hero";
import { LandingNav } from "@/components/organisms/landing/landing-nav";
import { LandingPracticeSection } from "@/components/organisms/landing/landing-practice-section";

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-medicore-white">
      <LandingNav />
      <main className="flex-1">
        <LandingHero />
        <LandingFeaturesBar />
        <LandingPracticeSection />
      </main>
      <LandingFooter />
    </div>
  );
}