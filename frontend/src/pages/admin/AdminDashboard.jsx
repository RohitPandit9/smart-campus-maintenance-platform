import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Loader2,
  ShieldCheck,
  UserPlus,
  Building2,
} from "lucide-react";
import dashboardApi from "../../services/api/dashboardApi";
import useAsync from "../../hooks/useAsync";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader, CardBody } from "../../components/ui/Card";
import StatCard from "../../components/ui/StatCard";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badge";
import { Skeleton } from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import Button from "../../components/ui/Button";
import {
  EMPTY_ANALYTICS_FILTERS,
  getAnalyticsDateRangeError,
} from "../../utils/analytics";
import { formatDate, formatDurationMs } from "../../utils/date";
import RecentActivity from "../../components/admin/RecentActivity";
import {
  TrendChart,
  CategoryChart,
  StatusChart,
  PriorityChart,
  DepartmentChart,
} from "../../components/admin/ReportCharts";
import ReportFilters from "../../components/admin/ReportFilters";

const actions = [
  ["Complaints", "/admin/complaints", ClipboardList],
  ["Add User", "/admin/users?add=1", UserPlus],
  ["Departments", "/admin/departments", Building2],
  ["Analytics", "/admin/analytics", BarChart3],
];

function RecentWork({ data, filters }) {
  const recent = data.recent;
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-3">
      <Card className="@container min-w-0 overflow-hidden xl:col-span-2">
        <CardHeader
          title="Recent Complaints"
          action={
            <Link
              className="whitespace-nowrap text-xs font-semibold text-teal hover:underline"
              to="/admin/complaints"
            >
              View all →
            </Link>
          }
        />
        {recent.length ? (
          <ul className="divide-y divide-line">
            {recent.map((c) => (
              <li key={c.id}>
                <Link
                  to={"/admin/complaints/" + encodeURIComponent(c.id)}
                  className="grid items-center gap-2 px-4 py-3 hover:bg-cream focus-visible:outline-offset-[-2px] @min-[560px]:grid-cols-[minmax(0,1fr)_6rem_7.5rem]"
                >
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="rounded-md bg-teal-soft px-2 py-1 font-mono font-semibold text-teal">
                        {c.id}
                      </span>
                      <span className="text-ink-soft">
                        {formatDate(c.createdAt)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]">
                      {c.title}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 @min-[560px]:contents">
                    <div>
                      <PriorityBadge priority={c.priority} />
                    </div>
                    <div>
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <CardBody>No complaints match the current filters.</CardBody>
        )}
      </Card>
      <RecentActivity report={data} filters={filters} />
    </div>
  );
}

function percentage(value) {
  return value == null ? "—" : `${Math.round(value)}%`;
}

export default function AdminDashboard() {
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

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Campus-wide maintenance overview."
        actions={
          <Link
            to="/admin/analytics"
            className="flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:border-teal"
          >
            <BarChart3 size={16} />
            Detailed Analytics
          </Link>
        }
      />
      <ReportFilters
        filters={filters}
        apply={(values) => setFilters((current) => ({ ...current, ...values }))}
      />
      {!dateRangeError &&
        (loading ? (
          <Skeleton className="h-56 rounded-xl" />
        ) : error ? (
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
        ) : (
          data && <Overview data={data} />
        ))}
      <nav aria-label="Quick actions">
        <h2 className="mb-3 text-sm font-semibold text-ink">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {actions.map(([label, path, Icon]) => (
            <Link
              key={label}
              to={path}
              className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-line bg-white px-2 py-3 text-sm font-medium text-ink hover:border-teal hover:text-teal"
            >
              <Icon className="text-teal" size={17} />
              {label}
            </Link>
          ))}
        </div>
      </nav>
      {!dateRangeError &&
        !loading &&
        !error &&
        data &&
        (data.counts.total ? (
          <DashboardContent data={data} filters={filters} />
        ) : (
          <EmptyState
            icon={BarChart3}
            title="No complaints match these filters"
            message="Reset or widen the filters to see campus complaint metrics."
          />
        ))}
    </div>
  );
}
function Overview({ data: { counts, metrics } }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <StatCard
        icon={ClipboardList}
        label="Total Complaints"
        value={counts.total}
        helper="All statuses"
      />
      <StatCard
        icon={Clock3}
        label="Pending"
        value={counts.submitted + counts.assigned + counts.reopened}
        helper={
          counts.submitted +
          " new · " +
          counts.assigned +
          " assigned · " +
          counts.reopened +
          " reopened"
        }
        tone="amber"
      />
      <StatCard
        icon={Loader2}
        label="In Progress"
        value={counts.inProgress}
        tone="blue"
        helper="Work underway"
      />
      <StatCard
        icon={CheckCircle2}
        label="Resolved"
        value={counts.resolved + counts.verified}
        helper={
          counts.resolved + " resolved · " + counts.verified + " verified"
        }
        tone="green"
      />
      <StatCard
        icon={AlertTriangle}
        label="Overdue"
        value={counts.overdue}
        helper="Open cases past an SLA deadline"
        tone="red"
      />
      <StatCard
        icon={ShieldCheck}
        label="SLA Compliance"
        value={percentage(metrics.slaComplianceRate)}
        helper={
          metrics.slaEligible +
          " eligible · Avg. resolution " +
          (metrics.averageResolutionHours == null
            ? "—"
            : formatDurationMs(metrics.averageResolutionHours * 36e5))
        }
        tone="purple"
      />
    </div>
  );
}
function DashboardContent({ data, filters }) {
  const { metrics, slaPerformance } = data;
  return (
    <>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <TrendChart data={data} />
        <StatusChart data={data} />
      </div>
      <RecentWork data={data} filters={filters} />
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <PriorityChart data={data} />
        <CategoryChart data={data} />
        <DepartmentChart data={data} />
      </div>
      <Card>
        <CardHeader
          title="SLA Performance by Priority"
          subtitle="Compliance includes completed complaints with both acknowledgement and resolution timestamps."
        />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                  {sla.eligible} eligible completed · {sla.resolved} resolved ·
                  Target {sla.acknowledgeHours}h / {sla.resolveHours}h
                </p>
              </div>
            ))}
          </div>
          {metrics.slaIncomplete > 0 && (
            <p className="mt-4 text-xs text-ink-soft">
              {metrics.slaIncomplete} completed complaint
              {metrics.slaIncomplete === 1 ? "" : "s"} excluded from compliance
              because an SLA timestamp is missing.
            </p>
          )}
        </CardBody>
      </Card>
    </>
  );
}
