import { useState } from "react";
import { ChevronDown } from "lucide-react";
import cn from "../../utils/cn";

const FAQS = [
  {
    q: "What is CampusCare AI?",
    a: "CampusCare AI is a smart campus maintenance platform that helps students report issues, coordinates maintenance teams, and gives administrators visibility into resolution progress across campus.",
  },
  {
    q: "Who can use the platform?",
    a: "Students report issues and track resolutions. Maintenance staff receive assignments and update progress. Administrators monitor operations, manage users, departments and locations, and review analytics.",
  },
  {
    q: "How do students report an issue?",
    a: "Students sign in, describe the problem, choose a category and campus location, and submit. The complaint appears immediately on their dashboard with a live status.",
  },
  {
    q: "How does AI assist with complaint management?",
    a: "The platform suggests a category, priority and responsible department based on the complaint text. In this demonstration the analysis is a deterministic mock — a real model can be plugged in later.",
  },
  {
    q: "Can staff review AI suggestions?",
    a: "Yes. Every suggestion is clearly labelled and staff or admins always make the final decision. AI never changes a complaint on its own.",
  },
  {
    q: "Does the platform work on mobile?",
    a: "Yes. The interface is fully responsive — dashboards, forms and tables adapt from phones to desktops, and navigation collapses into a mobile menu.",
  },
];

/** Accessible FAQ accordion (button triggers, aria wiring, keyboard friendly). */
export default function FaqAccordion() {
  const [open, setOpen] = useState(0);

  return (
    <section
      id="faq"
      className="scroll-mt-20 border-t border-line/70 bg-cream-dark py-20"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <p className="text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
          FAQ
        </p>
        <h2 className="mt-3 text-center font-serif text-2xl font-semibold text-ink sm:text-3xl">
          Questions, answered plainly.
        </h2>

        <div className="mt-10 overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          {FAQS.map((faq, i) => {
            const isOpen = open === i;
            return (
              <div
                key={faq.q}
                className={cn(i > 0 && "border-t border-slate-100")}
              >
                <button
                  type="button"
                  id={`faq-trigger-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${i}`}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-cream"
                >
                  <span className="text-sm font-semibold text-ink">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-teal transition-transform duration-200",
                      isOpen && "rotate-180",
                    )}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div
                    id={`faq-panel-${i}`}
                    role="region"
                    aria-labelledby={`faq-trigger-${i}`}
                    className="px-6 pb-5"
                  >
                    <p className="text-sm leading-relaxed text-ink-soft">
                      {faq.a}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
