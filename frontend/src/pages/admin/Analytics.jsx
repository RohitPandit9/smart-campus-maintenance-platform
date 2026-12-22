import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Clock3, ShieldCheck } from "lucide-react";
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
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Button from "../../components/ui/Button.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import AnalyticsFilters from "../../components/admin/AnalyticsFilters.jsx";
import { STATUS_LABELS, PRIORITY_LABELS } from "../../constants";
import { formatDateTime, formatDurationMs } from "../../utils/date";
import {
  EMPTY_ANALYTICS_FILTERS,
  getAnalyticsDateRangeError,
} from "../../utils/analytics";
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

const SLA_STATUS_LABELS = {
  ON_TRACK: "On track",
  ACKNOWLEDGEMENT_BREACHED: "Acknowledgement breached",
  RESOLUTION_BREACHED: "Resolution breached",
  COMPLETED_WITHIN_SLA: "Completed within SLA",
  COMPLETED_AFTER_SLA: "Completed after SLA",
  INCOMPLETE_DATA: "Incomplete data",
  NOT_APPLICABLE: "Not applicable",
};

const SLA_STATUS_CLASSES = {
  ON_TRACK: "border-green-200 bg-green-50 text-green-700",
  ACKNOWLEDGEMENT_BREACHED: "border-red-200 bg-red-50 text-red-700",
  RESOLUTION_BREACHED: "border-red-200 bg-red-50 text-red-700",
  COMPLETED_WITHIN_SLA: "border-green-200 bg-green-50 text-green-700",
  COMPLETED_AFTER_SLA: "border-amber-200 bg-amber-50 text-amber-700",
  INCOMPLETE_DATA: "border-amber-200 bg-amber-50 text-amber-700",
  NOT_APPLICABLE: "border-slate-200 bg-slate-50 text-slate-600",
};

function percentage(value) {
  return value == null ? "—" : `${Math.round(value)}%`;
}

function formatRemaining(value) {
  if (value == null) return "—";
  if (value === 0) return "Due now";
  const totalMinutes = Math.ceil(Math.abs(value) / 60000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const duration = days
    ? `${days}d ${hours}h`
    : hours
      ? `${hours}h ${minutes}m`
      : `${minutes}m`;
  return value < 0 ? `Overdue by ${duration}` : `${duration} remaining`;
}

function SlaStatus({ status }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
        SLA_STATUS_CLASSES[status] || SLA_STATUS_CLASSES.INCOMPLETE_DATA,
      )}
    >
      {SLA_STATUS_LABELS[status] || status}
    </span>
  );
}

export default function Analytics() {
  const [filters, setFilters] = useState({ ...EMPTY_ANALYTICS_FILTERS });
  const dateRangeError = getAnalyticsDateRangeError(filters);
  const { data, loading, error, reload } = useAsync(
    () =>
      dateRangeError
        ? Promise.resolve(null)
        : dashboardApi.getAnalytics(filters),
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
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 rounded-xl" />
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
          title="Analytics"
          description="Explore complaint volume, resolution performance, and SLA health."
        />
        <AnalyticsFilters
          filters={filters}
          onChange={updateFilter}
          onReset={() => setFilters({ ...EMPTY_ANALYTICS_FILTERS })}
        />
        <EmptyState
          icon={AlertTriangle}
          title="Could not load analytics"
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
          title="Analytics"
          description="Explore complaint volume, resolution performance, and SLA health."
        />
        <AnalyticsFilters
          filters={filters}
          onChange={updateFilter}
          onReset={() => setFilters({ ...EMPTY_ANALYTICS_FILTERS })}
        />
      </div>
    ) : null;
  }

  const hasComplaints = data.counts.total > 0;
  const statusData = data.byStatus.filter((item) => item.count > 0);
  const priorityData = data.byPriority.map((item) => ({
    ...item,
    label: PRIORITY_LABELS[item.name] || item.name,
  }));

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <PageHeader
        title="Analytics"
        description="Explore complaint volume, resolution performance, and SLA health."
      />

      <AnalyticsFilters
        filters={filters}
        onChange={updateFilter}
        onReset={() => setFilters({ ...EMPTY_ANALYTICS_FILTERS })}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          icon={BarChart3}
          label="Total Complaints"
          value={data.counts.total}
          tone="teal"
        />
        <StatCard
          icon={Clock3}
          label="Open / Pending"
          value={data.counts.open}
          tone="amber"
        />
        <StatCard
          icon={Clock3}
          label="Avg. Resolution"
          value={
            data.metrics.averageResolutionHours == null
              ? "—"
              : formatDurationMs(data.metrics.averageResolutionHours * 36e5)
          }
          helper="Only recorded resolution timestamps"
          tone="blue"
        />
        <StatCard
          icon={ShieldCheck}
          label="SLA Compliance"
          value={percentage(data.metrics.slaComplianceRate)}
          helper={`${data.metrics.slaEligible} eligible completed cases`}
          tone="green"
        />
        <StatCard
          icon={AlertTriangle}
          label="Overdue"
          value={data.counts.overdue}
          tone="red"
        />
        <StatCard
          icon={AlertTriangle}
          label="Missing SLA Data"
          value={data.metrics.slaIncomplete}
          helper="Completed cases excluded from compliance"
          tone="purple"
        />
      </div>

      <p className="text-sm text-ink-soft">
        Showing{" "}
        <span className="font-semibold text-ink">{data.counts.total}</span>{" "}
        complaints.
        {data.metrics.slaEligible === 0 &&
          " SLA compliance is unavailable because no completed complaint has both required SLA timestamps."}
      </p>

      {!hasComplaints ? (
        <EmptyState
          icon={BarChart3}
          title="No data for these filters"
          message="Try widening the date range or removing some filters."
        />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader
              title="Monthly Submission and Resolution Trends"
              subtitle={
                data.trendTruncated
                  ? "Showing the most recent 120 months. Submission counts use report dates; resolutions use recorded resolution events."
                  : "Submission counts use the original report date; resolution counts use recorded resolution events."
              }
            />
            <CardBody>
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart
                  data={data.monthlyTrend}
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

          <Card className="min-w-0 overflow-hidden">
            <CardHeader title="Complaints by Category" />
            <CardBody>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={data.byCategory}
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
                  <Bar dataKey="count" name="Complaints" radius={[4, 4, 0, 0]}>
                    {data.byCategory.map((item, index) => (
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

          <Card className="min-w-0 overflow-hidden">
            <CardHeader title="Complaints by Status" />
            <CardBody>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={statusData}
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
                    {statusData.map((item, index) => (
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
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={priorityData}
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
                    fill="#1f7a8c"
                    radius={[4, 4, 0, 0]}
                    name="Complaints"
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Department-wise Complaint Distribution" />
            <CardBody>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={data.byDepartment}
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
                    fill="#1f7a8c"
                    radius={[0, 4, 4, 0]}
                    name="Complaints"
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardBody>
          </Card>
        </div>
      )}

      <Card className="min-w-0 overflow-hidden">
        <CardHeader
          title="Department Performance"
          subtitle="Uses the same filters as the charts. Compliance excludes completed records missing SLA timestamps."
        />
        <TableWrapper>
          <THead
            columns={[
              { key: "department", label: "Department" },
              { key: "total", label: "Total" },
              { key: "pending", label: "Pending" },
              { key: "resolved", label: "Resolved" },
              { key: "average", label: "Avg. Resolution" },
              { key: "compliance", label: "SLA Compliance" },
              { key: "overdue", label: "Overdue" },
            ]}
          />
          <tbody>
            {data.departmentPerformance.map((department) => (
              <TRow key={department.departmentId || department.department}>
                <TCell className="font-medium text-ink">
                  {department.department}
                </TCell>
                <TCell>{department.total}</TCell>
                <TCell>{department.pending}</TCell>
                <TCell>{department.resolved}</TCell>
                <TCell>
                  {department.averageResolutionHours == null
                    ? "—"
                    : formatDurationMs(
                        department.averageResolutionHours * 36e5,
                      )}
                </TCell>
                <TCell>{percentage(department.slaComplianceRate)}</TCell>
                <TCell>{department.overdue}</TCell>
              </TRow>
            ))}
          </tbody>
        </TableWrapper>
        {!data.departmentPerformance.length && (
          <CardBody>
            <p className="text-sm text-ink-soft">
              No department data is available.
            </p>
          </CardBody>
        )}
      </Card>

      <Card className="min-w-0 overflow-hidden">
        <CardHeader
          title="Complaint SLA Monitoring"
          subtitle="Reopened complaints restart their SLA cycle at the latest recorded reopen time; original submission history is preserved."
        />
        {data.slaRecords.length ? (
          <TableWrapper>
            <THead
              columns={[
                { key: "complaint", label: "Complaint" },
                { key: "department", label: "Department" },
                { key: "submitted", label: "Submitted" },
                { key: "acknowledged", label: "Acknowledged" },
                { key: "ackDeadline", label: "Ack Deadline" },
                { key: "resolved", label: "Resolved" },
                { key: "resolutionDeadline", label: "Resolution Deadline" },
                { key: "remaining", label: "Remaining" },
                { key: "sla", label: "SLA Status" },
              ]}
            />
            <tbody>
              {data.slaRecords.map(({ complaint, department, assessment }) => (
                <TRow key={complaint.id}>
                  <TCell className="min-w-48">
                    <p className="font-medium text-ink">{complaint.id}</p>
                    <p className="max-w-56 truncate text-xs">
                      {complaint.title}
                    </p>
                  </TCell>
                  <TCell>{department}</TCell>
                  <TCell className="whitespace-nowrap">
                    {formatDateTime(complaint.createdAt)}
                  </TCell>
                  <TCell className="whitespace-nowrap">
                    {formatDateTime(assessment.acknowledgedAt)}
                  </TCell>
                  <TCell className="whitespace-nowrap">
                    {formatDateTime(assessment.acknowledgementDeadlineAt)}
                  </TCell>
                  <TCell className="whitespace-nowrap">
                    {formatDateTime(assessment.resolvedAt)}
                  </TCell>
                  <TCell className="whitespace-nowrap">
                    {formatDateTime(assessment.resolutionDeadlineAt)}
                  </TCell>
                  <TCell className="whitespace-nowrap">
                    {formatRemaining(assessment.remainingTimeMs)}
                  </TCell>
                  <TCell>
                    <SlaStatus status={assessment.status} />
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
    </div>
  );
}
