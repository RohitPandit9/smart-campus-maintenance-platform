import { LandingLogo } from "../../components/landing/LandingNavbar.jsx";
import cn from "../../utils/cn";

/**
 * Split-screen shell shared by Login and Register.
 * tone="light": cream brand panel with the campus photo fading in from the right.
 * tone="dark":  full-bleed campus photo under a deep navy overlay.
 * On mobile the brand panel stacks above the form panel.
 */
export default function AuthLayout({
  tone = "light",
  photo,
  headline,
  description,
  benefits = [],
  eyebrow,
  title,
  subtitle,
  children,
}) {
  const dark = tone === "dark";

  return (
    <div className="flex min-h-dvh flex-col bg-cream lg:flex-row">
      {/* Brand panel */}
      <div
        className={cn(
          "relative isolate flex flex-col overflow-hidden px-5 py-5 sm:px-8 sm:py-6 lg:w-1/2 lg:px-12 lg:py-10",
          dark ? "text-white" : "text-ink",
        )}
      >
        <img
          src={photo}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 -z-10",
            dark
              ? "bg-gradient-to-t from-ink-deep/95 via-ink-deep/65 to-ink-deep/30"
              : "bg-gradient-to-b from-cream/95 via-cream/90 to-cream/75 lg:bg-gradient-to-r lg:from-cream lg:from-35% lg:via-cream/90 lg:via-65% lg:to-cream/25",
          )}
        />

        <LandingLogo light={dark} tagline />

        <div
          className={cn(
            "max-w-md mt-4 lg:mt-0",
            dark ? "lg:mt-auto lg:pt-16" : "lg:my-auto",
          )}
        >
          {!dark && (
            <span className="block h-0.5 w-10 bg-teal" aria-hidden="true" />
          )}
          <h2
            className={cn(
              "font-serif text-2xl font-semibold leading-tight sm:text-3xl lg:text-4xl",
              dark ? "text-white" : "mt-3 text-ink lg:mt-5",
            )}
          >
            {headline}
          </h2>
          <p
            className={cn(
              "mt-2.5 text-sm leading-relaxed lg:mt-4",
              dark ? "text-white/90" : "text-ink",
            )}
          >
            {description}
          </p>
          <ul className="mt-4 space-y-2.5 lg:mt-8 lg:space-y-4">
            {benefits.map((benefit) => (
              <li
                key={benefit.text}
                className="flex items-center gap-3 text-sm"
              >
                {dark ? (
                  <benefit.icon
                    className="h-5 w-5 shrink-0 text-white"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-soft text-ink-deep lg:h-10 lg:w-10">
                    <benefit.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <span className={dark ? "text-white/95" : "font-medium text-ink"}>
                  {benefit.text}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p
          className={cn(
            "mt-5 text-[11px] lg:mt-10",
            dark
              ? "text-white/75"
              : "max-w-md border-t border-line/80 pt-3 text-ink-soft lg:pt-4",
          )}
        >
          © 2026 CampusCare AI · Smart Campus Maintenance Platform
        </p>
      </div>

      {/* Form panel */}
      <main className="flex flex-1 items-start justify-center bg-cream-dark/40 px-4 py-6 sm:px-8 sm:py-8 lg:w-1/2 lg:items-center lg:py-16">
        <div className="w-full max-w-xl">
          {eyebrow && (
            <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">
              <span className="h-0.5 w-8 bg-teal" aria-hidden="true" />
              {eyebrow}
            </p>
          )}
          <h1
            className={cn(
              "font-serif text-4xl font-semibold leading-tight text-ink sm:text-[44px]",
              eyebrow && "mt-4",
            )}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2.5 text-sm text-ink-soft">{subtitle}</p>
          )}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
