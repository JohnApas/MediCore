import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/utilities/constants/brand";

const links = [
  { href: "#platform", label: "Platform" },
  { href: "#features", label: "Features" },
  { href: "#why", label: "Why MEDICORE" },
] as const;

export function LandingNav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-medicore-white/95 backdrop-blur">
      <nav
        className="mx-auto flex max-w-[var(--max-width-page)] items-center gap-8 px-6 py-4"
        aria-label="Primary"
      >
        <a href="#" className="flex shrink-0 items-center gap-2.5 font-bold tracking-wide text-medicore-navy">
          <img
            src={BRAND.logoSrc}
            alt=""
            className="size-10 rounded-lg object-cover"
            width={40}
            height={40}
          />
          <span>{BRAND.name}</span>
        </a>
        <ul className="hidden flex-1 justify-center gap-8 md:flex">
          {links.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="text-[0.9375rem] font-medium text-medicore-navy transition-colors hover:text-medicore-teal"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-4">
          <Link
            to="/login"
            className="text-[0.9375rem] font-medium text-medicore-navy hover:text-medicore-teal"
          >
            Log in
          </Link>
          <Button asChild>
            <Link to="/register">
              Get started
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </nav>
    </header>
  );
}