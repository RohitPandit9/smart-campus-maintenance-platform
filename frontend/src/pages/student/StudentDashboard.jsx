import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ClipboardList,
  Clock,
  Loader2,
  CheckCircle2,
  PlusCircle,
  ArrowRight,
} from "lucide-react";
import dashboardApi from "../../services/api/dashboardApi";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardHeader, CardBody } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badge.jsx";
import { SkeletonStats, SkeletonList } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import RecentActivity from "../../components/admin/RecentActivity";
import complaintApi from "../../services/api/complaintApi";
import { timeAgo } from "../../utils/date";

const summaries = [
  ["Total Complaints", "total", "", ClipboardList, "teal"],
  ["Pending", "pending", "PENDING", Clock, "amber"],
  ["In Progress", "inProgress", "IN_PROGRESS", Loader2, "blue"],
  ["Resolved", "resolved", "COMPLETED", CheckCircle2, "green"],
];
const detailPath = (id) => "/student/complaints/" + encodeURIComponent(id);

function VerificationReminder({ data }) {
  const {
    data: pending,
    loading,
    error,
    reload,
  } = useAsync(async () => {
    let records = data.recent;
    if (
      data.counts.total > records.length &&
      data.counts.resolved >
        records.filter((c) => ["RESOLVED", "VERIFIED"].includes(c.status))
          .length
    ) {
      records = [];
      let page = 0;
      let result;
      do {
        result = await complaintApi.getComplaintPage(
          {
            status: "RESOLVED",
            page,
            size: 100,
            sortBy: "createdAt",
            sortDir: "desc",
          },
          { mine: true },
        );
        records.push(...result.content);
        page++;
      } while (page < result.totalPages);
    }
    return records.filter((c) => c.status === "RESOLVED" && c.resolution);
  }, [data]);
  if (error)
    return (
      <p className="text-sm text-ink-soft">
        Could not check pending verifications.{" "}
        <Button size="sm" variant="ghost" onClick={reload}>
          Retry
        </Button>
      </p>
    );
  if (loading || !pending?.length) return null;
  return (
    <section
      aria-label="Pending verification"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-teal/25 bg-teal-soft p-4"
    >
      <CheckCircle2 size={21} className="text-teal" />
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-sm font-semibold text-ink">
          Pending verification ({pending.length})
        </h2>
        <p className="text-sm text-ink-soft">
          Review the repair and confirm whether your issue is fixed.
        </p>
      </div>
      <Link
        className="inline-flex items-center gap-2 rounded-lg bg-ink-deep px-4 py-2 text-sm font-semibold text-white"
        to={
          pending.length === 1
            ? detailPath(pending[0].id)
            : "/student/complaints?status=RESOLVED"
        }
      >
        Review {pending.length === 1 ? "resolution" : "resolutions"}{" "}
        <ArrowRight size={15} />
      </Link>
    </section>
  );
}

function RecentComplaints({ recent }) {
  return (
    <Card className="@container min-w-0 self-start overflow-hidden xl:col-span-2">
      <CardHeader
        title="Recent Complaints"
        subtitle="Your latest maintenance requests"
        action={
          <Link
            to="/student/complaints"
            className="whitespace-nowrap text-xs font-semibold text-teal hover:underline"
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
                to={detailPath(c.id)}
                className="grid items-center gap-3 px-4 py-4 hover:bg-cream focus-visible:outline-offset-[-2px] @min-[540px]:grid-cols-[minmax(0,1fr)_6rem_7.5rem]"
              >
                <div className="min-w-0">
                  <span className="inline-block rounded-md bg-teal-soft px-2 py-1 font-mono text-xs font-semibold text-teal">
                    {c.id}
                  </span>
                  <p className="my-1 line-clamp-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]">
                    {c.title}
                  </p>
                  <p className="text-xs text-ink-soft [overflow-wrap:anywhere]">
                    {c.category} · Updated{" "}
                    <time dateTime={c.updatedAt}>{timeAgo(c.updatedAt)}</time>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 @min-[540px]:contents">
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
        <CardBody>
          <EmptyState
            icon={ClipboardList}
            title="No complaints yet"
            message="Report an issue to track its progress here."
            action={
              <Link className="font-semibold text-teal" to="/student/report">
                Report your first issue →
              </Link>
            }
          />
        </CardBody>
      )}
    </Card>
  );
}
export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(
    () => dashboardApi.getStudentDashboard(),
    [],
  );
  useEffect(() => {
    function sync(e) {
      if (e.key === "campuscare_mock_db_v1") reload();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("campuscare:mock-store", reload);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("campuscare:mock-store", reload);
    };
  }, [reload]);
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={
          "Good " + greeting() + ", " + (user?.name?.split(" ")[0] || "Student")
        }
        description="Track your campus maintenance requests and report new issues."
        actions={
          <Button onClick={() => navigate("/student/report")}>
            <PlusCircle size={16} />
            Report New Issue
          </Button>
        }
      />
      {error ? (
        <EmptyState
          icon={AlertTriangle}
          title="Could not load dashboard data"
          message={error.message || "Please try again."}
          action={
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          }
        />
      ) : loading ? (
        <SkeletonStats count={4} />
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {summaries.map(([label, key, status, icon, tone]) => (
                <Link
                  key={key}
                  to={
                    "/student/complaints" + (status ? "?status=" + status : "")
                  }
                  className="rounded-xl [&>div]:h-full hover:[&>div]:border-teal max-sm:[&>div]:flex-col max-sm:[&>div]:items-start max-sm:[&>div]:gap-2 max-sm:[&>div]:p-3"
                >
                  <StatCard
                    label={label}
                    icon={icon}
                    tone={tone}
                    value={data.counts[key]}
                  />
                </Link>
              ))}
            </div>
            <VerificationReminder data={data} />
          </>
        )
      )}
      {loading ? (
        <SkeletonList rows={5} />
      ) : (
        !error &&
        data && (
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-3">
            <RecentComplaints recent={data.recent} />
            <RecentActivity student report={data} />
          </div>
        )
      )}
    </div>
  );
}
function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}
