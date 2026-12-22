import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { LandingLogo } from "./LandingNavbar.jsx";

const FOOTER_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Features", href: "#features" },
];

/** Dark navy closing band: final CTA, brand, links and demo disclaimer. */
export default function LandingFooter() {
  return (
    <footer className="bg-ink-deep text-white">
      {/* Final CTA */}
      <div className="border-b border-white/10 px-4 py-12 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 text-center">
          <h2 className="font-serif text-xl font-semibold sm:text-2xl">
            Make every campus issue easier to resolve.
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="#home"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-ink-deep transition-colors hover:bg-teal-soft"
            >
              Explore the Platform{" "}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg border border-teal/70 px-5 py-2.5 text-sm font-semibold text-teal-soft transition-colors hover:bg-white/5"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>

      {/* Brand + links */}
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="max-w-sm">
          <LandingLogo light />
          <p className="mt-4 text-xs leading-relaxed text-slate-300/80">
            Smarter campus maintenance and issue management for a better
            tomorrow.
          </p>
          <p className="mt-4 text-[11px] text-slate-400/70">
            This is a demonstration project for educational purposes.
          </p>
        </div>
        <nav aria-label="Footer" className="md:justify-self-end">
          <ul className="flex flex-wrap gap-x-8 gap-y-3">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="text-xs font-medium text-slate-300/80 transition-colors hover:text-white"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <Link
                to="/login"
                className="text-xs font-medium text-teal-soft transition-colors hover:text-white"
              >
                Login
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
