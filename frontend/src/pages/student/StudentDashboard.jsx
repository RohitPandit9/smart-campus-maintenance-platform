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
  Sparkles,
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
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import { timeAgo } from "../../utils/date";

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(
    () => dashboardApi.getStudentDashboard(),
    [],
  );

  useEffect(() => {
    function handleStorageChange(event) {
      if (event.key === "campuscare_mock_db_v1") reload();
    }
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [reload]);

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Good ${greeting()}, ${user?.name?.split(" ")[0] || "Student"}`}
          description="Track your campus maintenance requests and report new issues."
          actions={
            <Button onClick={() => navigate("/student/report")}>
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report New Issue
            </Button>
          }
        />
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
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Good ${greeting()}, ${user?.name?.split(" ")[0] || "Student"}`}
        description="Track your campus maintenance requests and report new issues."
        actions={
          <Button onClick={() => navigate("/student/report")}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Report New Issue
          </Button>
        }
      />

      {loading ? (
        <>
          <SkeletonStats count={4} />
          <div className="mt-6">
            <SkeletonList rows={5} />
          </div>
        </>
      ) : data ? (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={ClipboardList}
              label="Total Complaints"
              value={data.counts.total}
              tone="teal"
            />
            <StatCard
              icon={Clock}
              label="Pending"
              value={data.counts.pending}
              tone="amber"
            />
            <StatCard
              icon={Loader2}
              label="In Progress"
              value={data.counts.inProgress}
              tone="blue"
            />
            <StatCard
              icon={CheckCircle2}
              label="Resolved"
              value={data.counts.resolved}
              tone="green"
            />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Recent complaints */}
            <div className="min-w-0 lg:col-span-2">
              <Card className="min-w-0 overflow-hidden">
                <CardHeader
                  title="Recent Complaints"
                  subtitle="Your latest maintenance requests"
                  action={
                    <Link
                      to="/student/complaints"
                      className="text-xs font-medium text-teal transition-colors hover:text-ink"
                    >
                      View all
                    </Link>
                  }
                />
                <CardBody className="p-0">
                  {data.recent.length === 0 ? (
                    <EmptyState
                      icon={ClipboardList}
                      title="No complaints yet"
                      message="When you report a campus issue, it will appear here with its current status."
                      action={
                        <Button
                          size="sm"
                          onClick={() => navigate("/student/report")}
                        >
                          <PlusCircle className="h-4 w-4" aria-hidden="true" />
                          Report your first issue
                        </Button>
                      }
                    />
                  ) : (
                    <TableWrapper>
                      <THead
                        columns={[
                          { key: "id", label: "ID" },
                          { key: "title", label: "Title" },
                          { key: "category", label: "Category" },
                          { key: "status", label: "Status" },
                          { key: "priority", label: "Priority" },
                          { key: "updated", label: "Updated" },
                        ]}
                      />
                      <tbody>
                        {data.recent.map((c) => (
                          <TRow
                            key={c.id}
                            onClick={() =>
                              navigate(`/student/complaints/${c.id}`)
                            }
                          >
                            <TCell className="whitespace-nowrap tabular font-mono text-xs text-teal">
                              {c.id}
                            </TCell>
                            <TCell className="max-w-[200px] truncate font-medium text-ink">
                              {c.title}
                            </TCell>
                            <TCell>{c.category}</TCell>
                            <TCell>
                              <StatusBadge status={c.status} />
                            </TCell>
                            <TCell>
                              <PriorityBadge priority={c.priority} />
                            </TCell>
                            <TCell className="text-xs text-ink-soft/60">
                              {timeAgo(c.updatedAt)}
                            </TCell>
                          </TRow>
                        ))}
                      </tbody>
                    </TableWrapper>
                  )}
                </CardBody>
              </Card>
            </div>

            {/* Recent activity */}
            <div>
              <Card>
                <CardHeader
                  title="Recent Activity"
                  subtitle="Latest updates on your complaints"
                />
                <CardBody>
                  {data.activity.length === 0 ? (
                    <p className="text-sm text-ink-soft/60">No activity yet.</p>
                  ) : (
                    <ul className="space-y-4">
                      {data.activity.slice(0, 6).map((event) => (
                        <li key={event.id} className="flex gap-3">
                          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal">
                            <Sparkles
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink">
                              {event.complaintId} —{" "}
                              {event.status.replace(/_/g, " ")}
                            </p>
                            <p className="truncate text-xs text-ink-soft">
                              {event.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-ink-soft/60">
                              {timeAgo(event.at)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>

              {/* Quick actions */}
              <Card className="mt-6">
                <CardHeader title="Quick Actions" />
                <CardBody className="space-y-2">
                  <Button
                    variant="secondary"
                    className="w-full justify-start"
                    onClick={() => navigate("/student/report")}
                  >
                    <PlusCircle
                      className="h-4 w-4 text-teal"
                      aria-hidden="true"
                    />
                    Report New Issue
                  </Button>
                  <Button
                    variant="secondary"
                    className="w-full justify-start"
                    onClick={() => navigate("/student/complaints")}
                  >
                    <ClipboardList
                      className="h-4 w-4 text-teal"
                      aria-hidden="true"
                    />
                    View All Complaints
                  </Button>
                </CardBody>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}
