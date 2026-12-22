import LandingNavbar from "../components/landing/LandingNavbar.jsx";
import LandingHero from "../components/landing/LandingHero.jsx";
import ValueStrip from "../components/landing/ValueStrip.jsx";
import ProblemSolution from "../components/landing/ProblemSolution.jsx";
import HowItWorks from "../components/landing/HowItWorks.jsx";
import FeaturesSection from "../components/landing/FeaturesSection.jsx";
import AiSection from "../components/landing/AiSection.jsx";
import ProductShowcase from "../components/landing/ProductShowcase.jsx";
import FaqAccordion from "../components/landing/FaqAccordion.jsx";
import LandingFooter from "../components/landing/LandingFooter.jsx";

/**
 * Public marketing page at "/".
 * Composition order follows the approved design reference:
 * hero → value strip → problem/solution → workflow → features → AI → tour → FAQ → footer.
 */
export default function Landing() {
  return (
    <div className="min-h-dvh bg-cream text-ink antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-ink-deep focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <LandingNavbar />
      <main id="main-content">
        <LandingHero />
        <ValueStrip />
        <ProblemSolution />
        <HowItWorks />
        <FeaturesSection />
        <AiSection />
        <ProductShowcase />
        <FaqAccordion />
      </main>
      <LandingFooter />
    </div>
  );
}
