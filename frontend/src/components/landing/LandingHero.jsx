import { Link } from "react-router-dom";
import { ArrowRight, Leaf } from "lucide-react";
import campusMap3d from "../../assets/campus-map-3d.webp";

/** Fades the rectangular edges of the render so it melts into the cream page. */
const MAP_MASK =
  "[mask-image:radial-gradient(75%_65%_at_50%_46%,black_58%,transparent_82%)]";

/**
 * The isometric campus render as a floating stage (the issue status pins and cards
 * are already embedded in campus-map-3d.webp). The slow float is reduced-motion safe.
 */
function CampusMapStage() {
  return (
    <div className="hero-float relative mx-auto w-full max-w-[680px] lg:max-w-none">
      <img
        src={campusMap3d}
        alt="Isometric 3D campus illustration showing live maintenance issue status cards"
        loading="eager"
        className={`w-full select-none ${MAP_MASK}`}
      />
      <div
        className="absolute inset-x-[22%] bottom-[3%] -z-10 h-10 rounded-[100%] bg-ink/10 blur-2xl"
        aria-hidden="true"
      />
    </div>
  );
}

export default function LandingHero() {
  return (
    <section
      id="home"
      className="relative overflow-hidden pb-16 pt-28 sm:pt-32"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        {/* Copy */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
            Campus operations, simplified
          </p>
          <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.1] text-ink sm:text-5xl lg:text-[3.4rem]">
            Better campuses start with every issue resolved.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
            One place to report maintenance issues, coordinate campus teams, and
            track every resolution—from the first report to the final fix.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#platform"
              className="inline-flex items-center gap-2 rounded-lg bg-ink-deep px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-ink"
            >
              Explore the Platform{" "}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white/90 px-5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink/40"
            >
              Sign In
            </Link>
          </div>

          <p className="mt-6 flex items-center gap-2 text-xs text-ink-soft">
            <Leaf className="h-3.5 w-3.5 text-teal" aria-hidden="true" />A smart
            campus maintenance and issue management platform.
          </p>
        </div>

        {/* 3D campus with floating issue cards */}
        <CampusMapStage />
      </div>
    </section>
  );
}
