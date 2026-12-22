import { BrandMark } from "../landing/LandingNavbar.jsx";

/** Centre-of-screen loader used while restoring the auth session. */
export default function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink-deep text-teal-soft shadow-lg">
          <BrandMark className="h-7 w-7" />
        </div>
        <div
          className="h-6 w-6 animate-spin rounded-full border-2 border-teal border-t-transparent"
          aria-hidden="true"
        />
        <p className="text-sm text-ink-soft">Loading CampusCare AI…</p>
      </div>
    </div>
  );
}
