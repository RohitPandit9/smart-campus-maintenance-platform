import { useMemo, useState } from "react";
import {
  Bell,
  CircleUser,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  Search,
} from "lucide-react";
import landingApi from "../../services/api/landingApi";
import { TinyPriorityBadge, TinyStatusBadge } from "./TinyBadge.jsx";
import cn from "../../utils/cn";

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Complaints", icon: Inbox },
  { label: "My Complaints", icon: ClipboardList },
  { label: "Notifications", icon: Bell },
  { label: "Profile", icon: CircleUser },
];

const FILTERS = [
  { id: "ALL", label: "All" },
  { id: "OPEN", label: "Open" },
  { id: "IN_PROGRESS", label: "In Progress" },
  { id: "RESOLVED", label: "Resolved" },
];

const OPEN_STATUSES = ["SUBMITTED", "ASSIGNED", "REOPENED"];

function matches(complaint, filter) {
  if (filter === "ALL") return true;
  if (filter === "OPEN") return OPEN_STATUSES.includes(complaint.status);
  return complaint.status === filter;
}

/**
 * Compact complaints-table preview (sidebar + filterable table) rendered from
 * live mock data, shown beside the feature list.
 */
export default function ComplaintsTablePreview() {
  const [filter, setFilter] = useState("ALL");
  const complaints = useMemo(() => landingApi.getPreviewComplaints(8), []);
  const rows = complaints.filter((c) => matches(c, filter)).slice(0, 4);

  // No public preview endpoint exists in real API mode (FE-001).
  if (!landingApi.hasPreviewData()) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-200/60">
      <div className="flex">
        {/* Mini sidebar */}
        <div className="hidden w-32 shrink-0 flex-col bg-ink-deep p-2.5 sm:flex">
          <div className="mb-3 flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-white/10">
              <ClipboardList
                className="h-3 w-3 text-teal-soft"
                aria-hidden="true"
              />
            </span>
            <span className="text-[9px] font-semibold text-white">
              CampusCare AI
            </span>
          </div>
          <ul className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => (
              <li
                key={item.label}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[8px] font-medium",
                  item.active ? "bg-teal text-white" : "text-slate-300/80",
                )}
              >
                <item.icon className="h-2.5 w-2.5" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        {/* Table panel */}
        <div className="min-w-0 flex-1 p-3.5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold text-ink">
              Recent Complaints
            </p>
            <div className="flex h-6 w-36 items-center gap-1.5 rounded-md border border-slate-200 px-2">
              <Search
                className="h-2.5 w-2.5 text-slate-400"
                aria-hidden="true"
              />
              <span className="truncate text-[8px] text-slate-400">
                Search complaints...
              </span>
            </div>
          </div>

          {/* Filter pills */}
          <div
            className="mb-2.5 flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter complaints by status"
          >
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[8px] font-semibold transition-colors",
                  filter === f.id
                    ? "bg-teal text-white"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[380px] text-left">
              <thead>
                <tr className="border-b border-slate-100">
                  {[
                    "ID",
                    "Title",
                    "Category",
                    "Location",
                    "Status",
                    "Priority",
                  ].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-1.5 pb-1.5 text-[8px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-slate-50 last:border-0"
                  >
                    <td className="tabular px-1.5 py-2 text-[8px] font-medium text-slate-400">
                      {c.id}
                    </td>
                    <td className="max-w-[110px] truncate px-1.5 py-2 text-[9px] font-semibold text-ink">
                      {c.title}
                    </td>
                    <td className="px-1.5 py-2 text-[8px] text-slate-500">
                      {c.category}
                    </td>
                    <td className="max-w-[90px] truncate px-1.5 py-2 text-[8px] text-slate-500">
                      {c.location}
                    </td>
                    <td className="px-1.5 py-2">
                      <TinyStatusBadge status={c.status} />
                    </td>
                    <td className="px-1.5 py-2">
                      <TinyPriorityBadge priority={c.priority} />
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-1.5 py-6 text-center text-[9px] text-slate-400"
                    >
                      No complaints in this view.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
