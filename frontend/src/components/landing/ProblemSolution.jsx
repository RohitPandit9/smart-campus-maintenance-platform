import { Eye, ListChecks, Signpost } from "lucide-react";
import { IMAGES } from "../../constants/images";

const PAINS = [
  { icon: Signpost, text: "Students do not know where to report problems." },
  {
    icon: ListChecks,
    text: "Teams struggle to prioritize and track requests.",
  },
  { icon: Eye, text: "Administrators lack a clear view of recurring issues." },
];

/** Editorial three-column problem → solution section. */
export default function ProblemSolution() {
  return (
    <section className="bg-white py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-0">
        {/* Problem */}
        <div className="lg:col-span-5 lg:pr-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
            The problem
          </p>
          <h2 className="mt-3 font-serif text-2xl font-semibold leading-snug text-ink sm:text-3xl">
            Maintenance should not depend on scattered messages.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-soft">
            From broken fans to water leaks, campus issues often get lost in
            chats, emails and phone calls. This leads to delays, confusion and
            repeated follow-ups.
          </p>

          <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-end">
            <img
              src={IMAGES.problem}
              alt="University campus buildings behind a green lawn"
              className="h-40 w-full max-w-xs rounded-lg object-cover shadow-sm"
              loading="lazy"
            />
            <div className="sm:pb-2">
              <p className="max-w-[170px] -rotate-2 font-hand text-xl leading-snug text-ink/80">
                A well-maintained campus builds a better tomorrow.
              </p>
              <svg
                viewBox="0 0 60 34"
                className="mt-1 h-8 w-14 text-ink/50"
                aria-hidden="true"
              >
                <path
                  d="M54 4 C 44 26, 28 30, 10 26 M16 21 l-6 5 l7 3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Pain points */}
        <div className="flex flex-col justify-center gap-7 lg:col-span-3 lg:border-l lg:border-line/70 lg:px-10">
          {PAINS.map((pain) => (
            <div key={pain.text} className="flex items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-400">
                <pain.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="pt-1 text-sm leading-relaxed text-ink-soft">
                {pain.text}
              </p>
            </div>
          ))}
        </div>

        {/* Solution */}
        <div className="lg:col-span-4 lg:border-l lg:border-line/70 lg:pl-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
            The solution
          </p>
          <h2 className="mt-3 font-serif text-2xl font-semibold leading-snug text-ink sm:text-3xl">
            One organized workflow for your entire campus.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            CampusCare AI brings students, staff and administrators together on
            a single platform with clear visibility, structured workflows and
            real-time updates.
          </p>
        </div>
      </div>
    </section>
  );
}
