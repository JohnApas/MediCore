import { BRAND } from "@/utilities/constants/brand";

export function LandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-medicore-white px-6 py-6">
      <div className="mx-auto grid max-w-[var(--max-width-page)] items-center gap-4 text-sm text-muted-foreground md:grid-cols-3">
        <a href="#" className="flex items-center gap-2 font-bold text-medicore-navy">
          <img
            src={BRAND.logoSrc}
            alt=""
            className="size-7 rounded-md object-cover"
            width={28}
            height={28}
          />
          <span>{BRAND.name}</span>
        </a>
        <p className="text-center">
          © {year} {BRAND.name}. {BRAND.tagline}
        </p>
        <p className="text-right font-medium text-medicore-navy md:text-right">
          Built for modern care teams
        </p>
      </div>
    </footer>
  );
}