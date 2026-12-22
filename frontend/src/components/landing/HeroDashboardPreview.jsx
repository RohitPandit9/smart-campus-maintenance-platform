import { useMemo } from "react";
import {
  Bell,
  CircleUser,
  ClipboardList,
  Droplets,
  Fan,
  FlaskConical,
  Inbox,
  LayoutDashboard,
  Search,
  Wrench,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import landingApi from "../../services/api/landingApi";
import { ROLES } from "../../constants";
import { timeAgo } from "../../utils/date";
import { TinyPriorityBadge } from "./TinyBadge.jsx";
import cn from "../../utils/cn";

const CATEGORY_ICONS = {
  Electrical: Fan,
  Plumbing: Droplets,
  "Lab Equipment": FlaskConical,
};

const PRIORITY_ICON_TONES = {
  LOW: "bg-green-50 text-green-600",
  MEDIUM: "bg-amber-50 text-amber-600",
  HIGH: "bg-red-50 text-red-500",
  CRITICAL: "bg-red-100 text-red-600",
};

const SIDEBAR_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Complaints", icon: Inbox },
  { label: "My Complaints", icon: ClipboardList },
  { label: "Notifications", icon: Bell },
  { label: "Profile", icon: CircleUser },
];

/**
 * Realistic mini-dashboard rendered from live mock data.
 * Built with React + CSS (not a screenshot) so it stays crisp and honest.
 */
export default function HeroDashboardPreview() {
  const stats = useMemo(() => landingApi.getPreviewStats(), []);
  const trend = useMemo(() => landingApi.getPreviewTrend(6), []);
  const issues = useMemo(() => landingApi.getPreviewComplaints(3), []);
  const student = useMemo(
    () => landingApi.getPreviewUsers().find((u) => u.role === ROLES.STUDENT),
    [],
  );

  // No public preview endpoint exists in real API mode (FE-001).
  if (!landingApi.hasPreviewData()) return null;
  const firstName = student ? student.name.split(" ")[0] : "there";
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const tiles = [
    {
      label: "Total Complaints",
      value: stats.total,
      icon: ClipboardList,
      tone: "bg-red-50 text-red-500",
    },
    {
      label: "Pending",
      value: stats.pending,
      icon: Inbox,
      tone: "bg-amber-50 text-amber-600",
    },
    {
      label: "In Progress",
      value: stats.inProgress,
      icon: Wrench,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: "Resolved",
      value: stats.resolved,
      icon: ClipboardList,
      tone: "bg-green-50 text-green-600",
    },
  ];

  return (
    <div className="w-full overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-2xl shadow-ink/20">
      <div className="flex">
        {/* Mini sidebar */}
        <div className="hidden w-36 shrink-0 flex-col bg-ink-deep p-3 sm:flex">
          <div className="mb-4 flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-white/10">
              <ClipboardList
                className="h-3 w-3 text-teal-soft"
                aria-hidden="true"
              />
            </span>
            <span className="text-[10px] font-semibold text-white">
              CampusCare AI
            </span>
          </div>
          <ul className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => (
              <li
                key={item.label}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[9px] font-medium",
                  item.active ? "bg-teal text-white" : "text-slate-300/80",
                )}
              >
                <item.icon className="h-3 w-3" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        {/* Main panel */}
        <div className="min-w-0 flex-1 p-4">
          {/* Topbar */}
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-7 flex-1 items-center gap-1.5 rounded-full bg-slate-100 px-3">
              <Search className="h-3 w-3 text-slate-400" aria-hidden="true" />
              <span className="truncate text-[9px] text-slate-400">
                Search complaints, locations, etc.
              </span>
            </div>
            <Bell className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-mist text-[8px] font-bold text-ink">
                {firstName.slice(0, 2).toUpperCase()}
              </span>
              <div className="hidden leading-tight md:block">
                <p className="text-[9px] font-semibold text-ink">
                  {student ? student.name : "Student"}
                </p>
                <p className="text-[8px] text-slate-400">Student</p>
              </div>
            </div>
          </div>

          <p className="text-sm font-bold text-ink">
            {greeting}, {firstName}!
          </p>
          <p className="mb-3 text-[9px] text-slate-400">
            Here's what's happening with your campus today.
          </p>

          {/* Stat tiles */}
          <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {tiles.map((tile) => (
              <div
                key={tile.label}
                className="flex items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-2"
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                    tile.tone,
                  )}
                >
                  <tile.icon className="h-3 w-3" aria-hidden="true" />
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="text-[8px] text-slate-400">{tile.label}</p>
                  <p className="tabular text-sm font-bold text-ink">
                    {tile.value}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-2 lg:grid-cols-2">
            {/* Trend chart */}
            <div className="rounded-lg border border-slate-100 p-2.5">
              <p className="mb-1 text-[9px] font-semibold text-ink">
                Complaints Trend
              </p>
              <div
                className="h-20 w-full"
                role="img"
                aria-label="Line chart of complaints submitted over the last six days"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={trend}
                    margin={{ top: 4, right: 4, left: 4, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="heroTrend"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#1f7a8c"
                          stopOpacity={0.25}
                        />
                        <stop
                          offset="100%"
                          stopColor="#1f7a8c"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 7, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis hide domain={[0, "dataMax + 2"]} />
                    <Area
                      type="monotone"
                      dataKey="submitted"
                      stroke="#1f7a8c"
                      strokeWidth={1.5}
                      fill="url(#heroTrend)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent issues */}
            <div className="rounded-lg border border-slate-100 p-2.5">
              <p className="mb-1.5 text-[9px] font-semibold text-ink">
                Recent Issues
              </p>
              <ul className="space-y-1.5">
                {issues.map((c) => {
                  const Icon = CATEGORY_ICONS[c.category] || Wrench;
                  return (
                    <li key={c.id} className="flex items-center gap-2">
                      <span
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                          PRIORITY_ICON_TONES[c.priority] ||
                            "bg-slate-100 text-slate-500",
                        )}
                      >
                        <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <p className="truncate text-[9px] font-semibold text-ink">
                          {c.title}
                        </p>
                        <p className="truncate text-[8px] text-slate-400">
                          {c.location}
                        </p>
                      </div>
                      <div className="shrink-0 text-right leading-tight">
                        <TinyPriorityBadge priority={c.priority} />
                        <p className="mt-0.5 text-[8px] text-slate-400">
                          {timeAgo(c.updatedAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
