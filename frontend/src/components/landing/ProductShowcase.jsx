import { useMemo, useState } from "react";
import { CheckCircle2, GraduationCap, ShieldCheck, Wrench } from "lucide-react";
import landingApi from "../../services/api/landingApi";
import { OPEN_STATUSES, ROLES } from "../../constants";
import { timeAgo } from "../../utils/date";
import { TinyPriorityBadge, TinyStatusBadge } from "./TinyBadge.jsx";
import cn from "../../utils/cn";

const TABS = [
  { id: "student", label: "Student View", icon: GraduationCap },
  { id: "staff", label: "Staff View", icon: Wrench },
  { id: "admin", label: "Admin View", icon: ShieldCheck },
];

const COPY = {
  student: {
    title: "Report once, track everywhere",
    text: "Students submit an issue in under a minute and follow every status change from their dashboard.",
    points: [
      "Simple guided report form",
      "Live status and priority updates",
      "Reopen resolved issues if needed",
    ],
  },
  staff: {
    title: "A focused queue for every team",
    text: "Staff see exactly what is assigned to them, what is unassigned in their department, and what is overdue.",
    points: [
      "Assigned and unassigned work",
      "One-click status updates",
      "Resolution notes with evidence",
    ],
  },
  admin: {
    title: "Whole-campus visibility",
    text: "Administrators monitor volumes, SLA compliance and department workload from a single overview.",
    points: [
      "Live counts and overdue alerts",
      "Category and department analytics",
      "User, location and SLA management",
    ],
  },
};

/** Interactive Student / Staff / Admin preview built from the mock store. */
export default function ProductShowcase() {
  const [tab, setTab] = useState("student");

  const { tiles, rows } = useMemo(() => {
    const users = landingApi.getPreviewUsers();
    const all = landingApi.getPreviewComplaints(20);
    const student = users.find((u) => u.role === ROLES.STUDENT);
    const staff = users.find((u) => u.role === ROLES.STAFF);

    if (tab === "student") {
      const mine = all.filter((c) => c.reportedBy === student?.id);
      return {
        tiles: [
          { label: "Reported", value: mine.length },
          {
            label: "In progress",
            value: mine.filter((c) => c.status === "IN_PROGRESS").length,
          },
          {
            label: "Resolved",
            value: mine.filter((c) =>
              ["RESOLVED", "VERIFIED"].includes(c.status),
            ).length,
          },
        ],
        rows: mine.slice(0, 3),
      };
    }
    if (tab === "staff") {
      const assigned = all.filter((c) => c.assignedTo === staff?.id);
      return {
        tiles: [
          { label: "Assigned", value: assigned.length },
          {
            label: "In progress",
            value: assigned.filter((c) => c.status === "IN_PROGRESS").length,
          },
          {
            label: "Resolved",
            value: assigned.filter((c) =>
              ["RESOLVED", "VERIFIED"].includes(c.status),
            ).length,
          },
        ],
        rows: assigned.slice(0, 3),
      };
    }
    return {
      tiles: [
        { label: "Total", value: all.length },
        {
          label: "Open",
          value: all.filter((c) => OPEN_STATUSES.includes(c.status)).length,
        },
        {
          label: "Resolved",
          value: all.filter((c) => ["RESOLVED", "VERIFIED"].includes(c.status))
            .length,
        },
      ],
      rows: all.slice(0, 3),
    };
  }, [tab]);

  const copy = COPY[tab];

  // No public preview endpoint exists in real API mode (FE-001): hide the
  // panel rather than showing zero-valued mock statistics.
  if (!landingApi.hasPreviewData()) return null;

  return (
    <section id="platform" className="scroll-mt-20 bg-white py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">
          The platform
        </p>
        <h2 className="mt-3 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          One workflow, three focused workspaces.
        </h2>

        {/* Tabs */}
        <div
          className="mt-8 flex justify-center"
          role="tablist"
          aria-label="Product views"
        >
          <div className="inline-flex flex-wrap justify-center gap-1 rounded-lg border border-line bg-cream p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`showcase-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`showcase-panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors",
                  tab === t.id
                    ? "bg-ink-deep text-white shadow-sm"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                <t.icon className="h-3.5 w-3.5" aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Panel */}
        <div
          role="tabpanel"
          id={`showcase-panel-${tab}`}
          aria-labelledby={`showcase-tab-${tab}`}
          className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
        >
          <div className="grid gap-8 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <h3 className="font-serif text-xl font-semibold text-ink">
                {copy.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                {copy.text}
              </p>
              <ul className="mt-5 space-y-2.5">
                {copy.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-sm text-ink-soft"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-teal"
                      aria-hidden="true"
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3">
              <div className="mb-3 grid grid-cols-3 gap-2.5">
                {tiles.map((tile) => (
                  <div
                    key={tile.label}
                    className="rounded-lg border border-slate-100 bg-cream px-3 py-2.5"
                  >
                    <p className="tabular text-lg font-bold text-ink">
                      {tile.value}
                    </p>
                    <p className="text-[10px] text-slate-400">{tile.label}</p>
                  </div>
                ))}
              </div>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                {rows.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-3 px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink">
                        {c.title}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-slate-400">
                        {c.location} · {timeAgo(c.updatedAt)}
                      </p>
                    </div>
                    <TinyStatusBadge status={c.status} />
                    <TinyPriorityBadge priority={c.priority} />
                  </li>
                ))}
                {rows.length === 0 && (
                  <li className="px-3.5 py-8 text-center text-xs text-slate-400">
                    No complaints in this view yet.
                  </li>
                )}
              </ul>
              <p className="mt-2.5 text-[10px] text-slate-400">
                Preview uses bundled demonstration data — no backend required.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
