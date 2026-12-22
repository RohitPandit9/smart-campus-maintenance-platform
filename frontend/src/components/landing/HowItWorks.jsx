import { PenLine, Share2, ListChecks } from "lucide-react";

const STEPS = [
  {
    number: "01",
    icon: PenLine,
    title: "Report the issue",
    text: "Students provide the issue description and campus location.",
  },
  {
    number: "02",
    icon: Share2,
    title: "Route and resolve",
    text: "The relevant team reviews the request, takes ownership and updates its progress.",
  },
  {
    number: "03",
    icon: ListChecks,
    title: "Verify and improve",
    text: "Students track resolution while administrators identify recurring problems.",
  },
];

/** Thin hand-drawn style connector arrow between steps. */
function StepArrow() {
  return (
    <svg
      viewBox="0 0 64 12"
      className="hidden h-3 w-14 text-ink/40 lg:block"
      aria-hidden="true"
    >
      <path
        d="M0 6 H54 M48 1.5 L56 6 L48 10.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Three-step workflow on a warm cream band, connected by arrows. */
export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-line/70 bg-cream-dark py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
          How it works
        </p>
        <h2 className="mt-3 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          From report to resolution — in 3 simple steps.
        </h2>

        <div className="mt-12 grid gap-10 lg:grid-cols-3 lg:gap-0">
          {STEPS.map((step, i) => (
            <div
              key={step.number}
              className="relative flex gap-6 lg:block lg:pr-10"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-mist text-teal">
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold tracking-wide text-teal">
                  {step.number}
                </span>
                {i < STEPS.length - 1 && (
                  <span className="ml-auto hidden lg:block">
                    <StepArrow />
                  </span>
                )}
              </div>
              <div className="lg:mt-5">
                <h3 className="text-sm font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-ink-soft">
                  {step.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
