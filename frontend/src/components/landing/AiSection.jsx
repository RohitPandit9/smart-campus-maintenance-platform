import { Info, Leaf } from "lucide-react";
import toast from "react-hot-toast";
import { IMAGES } from "../../constants/images";

const SUGGESTIONS = [
  { label: "Category", value: "Electrical" },
  { label: "Priority", value: "High", tone: "bg-red-50 text-red-600" },
  { label: "Department", value: "Electrical Maintenance" },
  { label: "Summary", value: "Power outage in Lab 3 (Block B)" },
];

function demoNotice() {
  toast("Demo only — in the app, staff review every AI suggestion.");
}

/** AI-assistance highlight: photo, analysis card and honest positioning copy. */
export default function AiSection() {
  return (
    <section className="border-y border-line/70 bg-cream-dark py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
        {/* Photography */}
        <div className="lg:col-span-4">
          <img
            src={IMAGES.ai}
            alt="Students collaborating around a laptop on campus"
            className="h-56 w-full rounded-lg object-cover shadow-sm lg:h-72"
            loading="lazy"
          />
        </div>

        {/* Analysis card */}
        <div className="relative z-10 lg:col-span-4 lg:-ml-16">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-300/40">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Leaf className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                AI Analysis (Suggestion)
              </p>
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-green-700">
                Demo
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              The system analyzes your complaint and suggests:
            </p>

            <dl className="mt-4 space-y-2">
              {SUGGESTIONS.map((row) => (
                <div key={row.label} className="flex items-center gap-3">
                  <dt className="w-20 shrink-0 text-[11px] text-slate-500">
                    {row.label}
                  </dt>
                  <dd className="flex-1 rounded-md bg-slate-50 px-2.5 py-1.5">
                    <span
                      className={
                        row.tone
                          ? `rounded-full px-2 py-0.5 text-[10px] font-semibold ${row.tone}`
                          : "text-[11px] font-medium text-ink"
                      }
                    >
                      {row.value}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={demoNotice}
                className="flex-1 rounded-lg bg-ink-deep px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-ink"
              >
                Use Suggestion
              </button>
              <button
                type="button"
                onClick={demoNotice}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-semibold text-ink transition-colors hover:border-ink/40"
              >
                Edit Manually
              </button>
            </div>
          </div>
        </div>

        {/* Copy */}
        <div className="lg:col-span-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
            AI-powered assistance
          </p>
          <h2 className="mt-3 font-serif text-2xl font-semibold leading-snug text-ink sm:text-3xl">
            Less time sorting requests. More time fixing problems.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Our AI helps by suggesting categories, priority and responsible
            departments. Staff can review and confirm the final decisions.
          </p>
          <div className="mt-6 flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-deep text-white">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-ink-soft">
              AI provides suggestions, not automatic decisions.
              <br />
              You stay in control.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
