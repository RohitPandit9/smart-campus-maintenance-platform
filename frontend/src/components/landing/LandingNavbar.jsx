import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import cn from "../../utils/cn";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Platform", href: "#platform" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Features", href: "#features" },
  { label: "FAQ", href: "#faq" },
];

/** Line-art campus building with a check badge — the brand mark from the design reference. */
export function BrandMark({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 40V18l9-8 9 8v22" />
      <path d="M11 22h8M11 28h8M11 34h8" />
      <path d="M24 20h16v7" />
      <path d="M4 40h20" />
      <circle cx="33" cy="33" r="9" />
      <path d="m29.5 33 2.6 2.6 5.4-5.4" />
    </svg>
  );
}

/** Brand mark + wordmark (optional tagline). */
export function LandingLogo({ light = false, tagline = false }) {
  return (
    <Link
      to="/"
      className="flex items-center gap-3"
      aria-label="CampusCare AI home"
    >
      <BrandMark
        className={cn(
          "h-10 w-10 shrink-0",
          light ? "text-white" : "text-ink-deep",
        )}
      />
      <span className="flex flex-col">
        <span
          className={cn(
            "whitespace-nowrap text-lg font-bold leading-tight tracking-tight",
            light ? "text-white" : "text-ink",
          )}
        >
          CampusCare AI
        </span>
        {tagline && (
          <span
            className={cn(
              "mt-0.5 text-[9px] font-semibold uppercase tracking-[0.22em]",
              light ? "text-white/70" : "text-slate-500",
            )}
          >
            Smart Campus Maintenance
          </span>
        )}
      </span>
    </Link>
  );
}

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [active, setActive] = useState("#home");

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-200",
        scrolled || mobileOpen
          ? "border-b border-line bg-cream/95 backdrop-blur"
          : "border-b border-transparent bg-cream/80 backdrop-blur",
      )}
    >
      <nav
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
        aria-label="Main"
      >
        <LandingLogo />

        {/* Desktop links */}
        <ul className="hidden items-center gap-6 lg:flex xl:gap-7">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                onClick={() => setActive(link.href)}
                className={cn(
                  "relative whitespace-nowrap py-1 text-[13px] font-medium transition-colors",
                  active === link.href
                    ? "text-ink"
                    : "text-ink-soft hover:text-ink",
                )}
                aria-current={active === link.href ? "page" : undefined}
              >
                {link.label}
                <span
                  className={cn(
                    "absolute -bottom-0.5 left-0 h-0.5 w-full rounded-full bg-teal transition-opacity",
                    active === link.href ? "opacity-100" : "opacity-0",
                  )}
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Link
            to="/login"
            className="whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-ink/40"
          >
            Sign In
          </Link>
          <Link
            to="/register"
            className="whitespace-nowrap rounded-lg bg-ink-deep px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-ink"
          >
            Get Started
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg p-2 text-ink transition-colors hover:bg-cream-dark lg:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </nav>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-line bg-cream px-4 pb-5 pt-3 lg:hidden">
          <ul className="space-y-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => {
                    setActive(link.href);
                    setMobileOpen(false);
                  }}
                  className="block rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-cream-dark hover:text-ink"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-ink"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg bg-ink-deep px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
