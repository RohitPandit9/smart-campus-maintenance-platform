import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  FolderOpen,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Timer,
  UserCheck,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import dashboardApi from "../../services/api/dashboardApi";
import useAsync from "../../hooks/useAsync";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Card, { CardHeader, CardBody } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badge.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import { SkeletonStats, Skeleton } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Button from "../../components/ui/Button.jsx";
import AnalyticsFilters from "../../components/admin/AnalyticsFilters.jsx";
import {
  EMPTY_ANALYTICS_FILTERS,
  getAnalyticsDateRangeError,
} from "../../utils/analytics";
import { formatDate, timeAgo, formatDurationMs } from "../../utils/date";
import {
  STATUS_LABELS,
  STATUS_DOT_COLORS,
  PRIORITY_LABELS,
} from "../../constants";
import cn from "../../utils/cn";

const CHART_COLORS = [
  "#1f7a8c",
  "#123c4b",
  "#f59e0b",
  "#10b981",
  "#ef4444",
  "#46626e",
  "#8b5cf6",
  "#e8b04b",
];

function percentage(value) {
  return value == null ? "—" : `${Math.round(value)}%`;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ ...EMPTY_ANALYTICS_FILTERS });
  const dateRangeError = getAnalyticsDateRangeError(filters);
  const { data, loading, error, reload } = useAsync(
    () =>
      dateRangeError
        ? Promise.resolve(null)
        : dashboardApi.getAdminDashboard(filters),
    [filters, dateRangeError],
  );

  useEffect(() => {
    function handleStoreChange(event) {
      if (!event.key || event.key === "campuscare_mock_db_v1") reload();
    }
    window.addEventListener("storage", handleStoreChange);
    window.addEventListener("campuscare:mock-store", handleStoreChange);
    return () => {
      window.removeEventListener("storage", handleStoreChange);
      window.removeEventListener("campuscare:mock-store", handleStoreChange);
    };
  }, [reload]);

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonStats count={10} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Admin Dashboard"
          description="Campus-wide maintenance overview."
        />
        <AnalyticsFilters
          filters={filters}
          onChange={updateFilter}
          onReset={() => setFilters({ ...EMPTY_ANALYTICS_FILTERS })}
        />
        <EmptyState
          icon={AlertTriangle}
          title="Could not load dashboard data"
          message={error.message}
          action={
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  if (!data) {
    return dateRangeError ? (
      <div className="space-y-6">
        <PageHeader
          title="Admin Dashboard"
          description="Campus-wide maintenance overview."
        />
        <AnalyticsFilters
          filters={filters}
          onChange={updateFilter}
          onReset={() => setFilters({ ...EMPTY_ANALYTICS_FILTERS })}
        />
      </div>
    ) : null;
  }

  const {
    counts,
    metrics,
    byCategory,
    byStatus,
    byPriority,
    byDepartment,
    monthlyTrend,
    slaPerformance,
    recent,
    activity,
  } = data;
  const priorityChartData = byPriority.map((item) => ({
    ...item,
    label: PRIORITY_LABELS[item.name] || item.name,
  }));
  const statusChartData = byStatus.filter((item) => item.count > 0);
  const totalSlaEligible = metrics.slaEligible;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Campus-wide maintenance overview."
        actions={
          <Button
            variant="secondary"
            onClick={() => navigate("/admin/analytics")}
          >
            <BarChart3 className="h-4 w-4" /> Detailed Analytics
          </Button>
        }
      />

      <AnalyticsFilters
        filters={filters}
        onChange={updateFilter}
        onReset={() => setFilters({ ...EMPTY_ANALYTICS_FILTERS })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          icon={ClipboardList}
          label="Total Complaints"
          value={counts.total}
          tone="teal"
        />
        <StatCard
          icon={FilePlus2}
          label="Newly Submitted"
          value={counts.submitted}
          tone="blue"
        />
        <StatCard
          icon={UserCheck}
          label="Assigned"
          value={counts.assigned}
          tone="purple"
        />
        <StatCard
          icon={Loader2}
          label="In Progress"
          value={counts.inProgress}
          tone="amber"
        />
        <StatCard
          icon={CheckCircle2}
          label="Resolved"
          value={counts.resolved}
          tone="green"
        />
        <StatCard
          icon={BadgeCheck}
          label="Verified"
          value={counts.verified}
          tone="green"
        />
        <StatCard
          icon={RotateCcw}
          label="Reopened"
          value={counts.reopened}
          tone="purple"
        />
        <StatCard
          icon={AlertTriangle}
          label="Overdue"
          value={counts.overdue}
          tone="red"
        />
        <StatCard
          icon={Timer}
          label="Avg. Resolution"
          value={
            metrics.averageResolutionHours == null
              ? "—"
              : formatDurationMs(metrics.averageResolutionHours * 36e5)
          }
          helper="Resolved cases with a recorded resolution time"
          tone="teal"
        />
        <StatCard
          icon={ShieldCheck}
          label="SLA Compliance"
          value={percentage(metrics.slaComplianceRate)}
          helper={`${totalSlaEligible} completed cases with complete SLA timestamps`}
          tone="blue"
        />
      </div>

      {counts.total === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No complaints match these filters"
          message="Reset or widen the filters to see campus complaint metrics."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Monthly Complaint Trends"
                subtitle={
                  data.trendTruncated
                    ? "Showing the most recent 120 months in the selected range."
                    : "Submission and resolution events"
                }
              />
              <CardBody>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart
                    data={monthlyTrend}
                    margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 10 }}
                      stroke="#46626e"
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="#46626e"
                      allowDecimals={false}
                    />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="submitted"
                      stroke="#1f7a8c"
                      fill="#1f7a8c"
                      fillOpacity={0.12}
                      name="Submitted"
                    />
                    <Area
                      type="monotone"
                      dataKey="resolved"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.12}
                      name="Resolved"
                    />
                    <Legend />
                  </AreaChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Complaints by Category" />
              <CardBody>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={byCategory}
                    margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10 }}
                      stroke="#46626e"
                      angle={-20}
                      textAnchor="end"
                      height={55}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="#46626e"
                      allowDecimals={false}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Complaints"
                      radius={[4, 4, 0, 0]}
                    >
                      {byCategory.map((item, index) => (
                        <Cell
                          key={item.categoryId || item.name}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Complaints by Status" />
              <CardBody>
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={82}
                      dataKey="count"
                      nameKey="name"
                      label={({ name, count }) =>
                        `${STATUS_LABELS[name] || name}: ${count}`
                      }
                      labelLine={false}
                    >
                      {statusChartData.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [
                        value,
                        STATUS_LABELS[name] || name,
                      ]}
                    />
                    <Legend formatter={(name) => STATUS_LABELS[name] || name} />
                  </PieChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Complaints by Priority" />
              <CardBody>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={priorityChartData}
                    margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11 }}
                      stroke="#46626e"
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      stroke="#46626e"
                      allowDecimals={false}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Complaints"
                      fill="#1f7a8c"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="Department Complaint Distribution"
                subtitle="Department mapping is derived from each complaint's saved department/category."
              />
              <CardBody>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={byDepartment}
                    layout="vertical"
                    margin={{ top: 5, right: 10, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6ded1" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11 }}
                      stroke="#46626e"
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fontSize: 11 }}
                      stroke="#46626e"
                      width={120}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Complaints"
                      fill="#1f7a8c"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="SLA Performance by Priority"
              subtitle="Compliance includes completed complaints with both acknowledgement and resolution timestamps."
            />
            <CardBody>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {slaPerformance.map((sla) => (
                  <div
                    key={sla.name}
                    className="rounded-lg border border-line bg-cream p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <PriorityBadge priority={sla.name} />
                      <span className="text-sm font-semibold tabular text-ink">
                        {percentage(sla.compliance)}
                      </span>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-mist">
                      <div
                        className="h-full rounded-full bg-teal transition-all"
                        style={{ width: `${sla.compliance ?? 0}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-ink-soft">
                      {sla.eligible} eligible completed · {sla.resolved}{" "}
                      resolved · Target {sla.acknowledgeHours}h /{" "}
                      {sla.resolveHours}h
                    </p>
                  </div>
                ))}
              </div>
              {metrics.slaIncomplete > 0 && (
                <p className="mt-4 text-xs text-ink-soft">
                  {metrics.slaIncomplete} completed complaint
                  {metrics.slaIncomplete === 1 ? "" : "s"} excluded from
                  compliance because an SLA timestamp is missing.
                </p>
              )}
            </CardBody>
          </Card>
        </>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Recent Complaints"
            action={
              <button
                type="button"
                onClick={() => navigate("/admin/complaints")}
                className="cursor-pointer text-xs font-medium text-teal transition-colors hover:text-ink"
              >
                View All →
              </button>
            }
          />
          {recent.length ? (
            <TableWrapper>
              <THead
                columns={[
                  { key: "id", label: "ID" },
                  { key: "title", label: "Title" },
                  { key: "priority", label: "Priority" },
                  { key: "status", label: "Status" },
                  { key: "date", label: "Date" },
                ]}
              />
              <tbody>
                {recent.map((complaint) => (
                  <TRow
                    key={complaint.id}
                    onClick={() =>
                      navigate(`/admin/complaints/${complaint.id}`)
                    }
                  >
                    <TCell className="text-xs font-medium text-teal">
                      {complaint.id}
                    </TCell>
                    <TCell className="max-w-56 truncate text-sm font-medium text-ink">
                      {complaint.title}
                    </TCell>
                    <TCell>
                      <PriorityBadge priority={complaint.priority} />
                    </TCell>
                    <TCell>
                      <StatusBadge status={complaint.status} />
                    </TCell>
                    <TCell className="text-xs text-ink-soft/60">
                      {formatDate(complaint.createdAt)}
                    </TCell>
                  </TRow>
                ))}
              </tbody>
            </TableWrapper>
          ) : (
            <CardBody>
              <p className="text-sm text-ink-soft">
                No complaints match the current filters.
              </p>
            </CardBody>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent Activity" />
          <CardBody className="space-y-3">
            {activity.length ? (
              activity.map((event) => (
                <div key={event.id} className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      STATUS_DOT_COLORS[event.status] || "bg-slate-300",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-ink-soft">
                      <span className="font-medium text-teal">
                        {event.complaintId}
                      </span>{" "}
                      <span className="text-ink-soft/60">→</span>{" "}
                      {STATUS_LABELS[event.status] || event.status}
                    </p>
                    <p className="text-xs text-ink-soft/60">
                      {timeAgo(event.at)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-ink-soft">
                No status activity is available.
              </p>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
