import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Clock3, ShieldCheck } from "lucide-react";
import dashboardApi from "../../services/api/dashboardApi";
import useAsync from "../../hooks/useAsync";
import PageHeader from "../../components/ui/PageHeader.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Button from "../../components/ui/Button.jsx";
import {
  DepartmentPerformance,
  SlaMonitoring,
} from "../../components/admin/AnalyticsTables";
import {
  TrendChart,
  CategoryChart,
  StatusChart,
  PriorityChart,
  DepartmentChart,
} from "../../components/admin/ReportCharts";
import ReportFilters from "../../components/admin/ReportFilters";
import { formatDurationMs } from "../../utils/date";
import {
  EMPTY_ANALYTICS_FILTERS,
  getAnalyticsDateRangeError,
} from "../../utils/analytics";
function percentage(value) {
  return value == null ? "—" : `${Math.round(value)}%`;
}

export default function Analytics() {
  const [filters, setFilters] = useState({ ...EMPTY_ANALYTICS_FILTERS });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const dateRangeError = getAnalyticsDateRangeError(filters);
  const {
    data: result,
    loading,
    error,
    reload,
  } = useAsync(
    async () =>
      dateRangeError
        ? null
        : {
            filters,
            report: await dashboardApi.getAnalytics({
              ...filters,
              page: page - 1,
              size,
            }),
          },
    [filters, page, size, dateRangeError],
  );
  const data = result?.filters === filters ? result.report : null;
  useEffect(() => {
    if (
      !loading &&
      data &&
      page >
        Math.max(
          1,
          data.slaPagination?.totalPages ??
            Math.ceil(data.slaRecords.length / size),
        )
    )
      setPage(1);
  }, [data, page, size, loading]);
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
  function apply(values) {
    setPage(1);
    setFilters((current) => ({ ...current, ...values }));
  }
  return (
    <div className="min-w-0 max-w-full space-y-6">
      <PageHeader
        title="Analytics"
        description="Explore complaint volume, resolution performance, and SLA health."
      />
      <ReportFilters filters={filters} apply={apply} />
      {dateRangeError ? null : error ? (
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
      ) : !data ? (
        <Skeleton className="h-72 rounded-xl" />
      ) : (
        <>
          <div aria-busy={loading} className="space-y-6">
            <Charts data={data} />
            <DepartmentPerformance
              key={JSON.stringify(filters)}
              rows={data.departmentPerformance}
            />
            <SlaMonitoring
              key={JSON.stringify(filters)}
              report={data}
              filters={filters}
              page={page}
              size={size}
              setPage={setPage}
              setSize={setSize}
              busy={loading}
            />
          </div>
        </>
      )}
    </div>
  );
}
function Charts({ data }) {
  const hasComplaints = data.counts.total > 0;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
          <TrendChart data={data} />
          <CategoryChart data={data} />
          <StatusChart data={data} />
          <PriorityChart data={data} />
          <DepartmentChart data={data} />
        </div>
      )}
    </>
  );
}
