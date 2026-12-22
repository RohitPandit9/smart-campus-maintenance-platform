import {
  BadgeCheck,
  Bell,
  ClipboardCheck,
  Sparkles,
  SquarePen,
  Users,
} from "lucide-react";
import ComplaintsTablePreview from "./ComplaintsTablePreview.jsx";

const LEFT_FEATURES = [
  {
    icon: SquarePen,
    title: "Complaint reporting and tracking",
    text: "Quick and easy issue submission with real-time status updates.",
  },
  {
    icon: BadgeCheck,
    title: "Role-based dashboards",
    text: "Student, staff and admin views with relevant information.",
  },
  {
    icon: Sparkles,
    title: "AI-assisted suggestions",
    text: "Get category, priority and department suggestions (reviewed by staff).",
  },
  {
    icon: Bell,
    title: "SLA monitoring and alerts",
    text: "Track resolution targets and get notified about overdue issues.",
  },
];

const RIGHT_FEATURES = [
  {
    icon: Users,
    title: "Campus maintenance analytics",
    text: "Identify recurring issues and improve facility management.",
  },
  {
    icon: ClipboardCheck,
    title: "Resolution evidence and feedback",
    text: "Upload images, add notes and get student feedback.",
  },
];

function FeatureItem({ icon: Icon, title, text }) {
  return (
    <div className="flex items-start gap-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mist text-teal">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-ink-soft">
          {text}
        </p>
      </div>
    </div>
  );
}

/** Feature list + live table preview + AI assistant note, in mixed columns. */
export default function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-20 bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
          Powerful features
        </p>
        <h2 className="mt-3 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          Everything you need for a smarter campus.
        </h2>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-7 lg:col-span-3">
            {LEFT_FEATURES.map((f) => (
              <FeatureItem key={f.title} {...f} />
            ))}
          </div>

          <div className="lg:col-span-6">
            <ComplaintsTablePreview />
          </div>

          <div className="space-y-7 lg:col-span-3">
            {RIGHT_FEATURES.map((f) => (
              <FeatureItem key={f.title} {...f} />
            ))}
            <div className="flex items-start gap-3.5 rounded-lg bg-teal-soft/70 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-teal shadow-sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-teal">
                  AI Assistant (Demo)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  Ask questions, get insights and make data-driven decisions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
