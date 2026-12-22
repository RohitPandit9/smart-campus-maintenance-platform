import { BarChart3, ShieldCheck, Users } from "lucide-react";

const VALUES = [
  {
    icon: ShieldCheck,
    title: "Transparent issue tracking",
    text: "Know the status, location and progress of every complaint.",
  },
  {
    icon: Users,
    title: "Clear team ownership",
    text: "The right team gets the right request, right away.",
  },
  {
    icon: BarChart3,
    title: "Measurable resolution progress",
    text: "Track performance, spot patterns and improve over time.",
  },
];

/** Horizontal value-proposition strip on a warm cream band. */
export default function ValueStrip() {
  return (
    <section className="border-y border-line/70 bg-cream-dark">
      <div className="mx-auto grid max-w-6xl divide-y divide-line/70 px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-y-0">
        {VALUES.map((value) => (
          <div
            key={value.title}
            className="flex items-start gap-4 px-2 py-8 md:px-8"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-mist text-ink">
              <value.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-serif text-base font-semibold text-ink">
                {value.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                {value.text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
