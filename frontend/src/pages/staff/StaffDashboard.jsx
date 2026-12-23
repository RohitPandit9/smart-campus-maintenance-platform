import useImageRead, { IMAGE_ACCEPT } from "../../hooks/useImageRead";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ClipboardList,
  Clock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Search,
  SlidersHorizontal,
  EllipsisVertical,
} from "lucide-react";
import toast from "react-hot-toast";
import dashboardApi from "../../services/api/dashboardApi";
import complaintApi from "../../services/api/complaintApi";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  PRIORITIES,
  STATUS_LABELS,
  PRIORITY_LABELS,
  OPEN_STATUSES,
  STATUS_TRANSITIONS,
} from "../../constants";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardHeader, CardBody } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badge.jsx";
import { Select, TextInput } from "../../components/ui/FormField.jsx";
import DirectoryPagination from "../../components/ui/DirectoryPagination";
import { evaluateComplaintSla } from "../../utils/sla";
import { SkeletonStats, SkeletonList } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { TextArea, FormField } from "../../components/ui/FormField.jsx";
import { formatDate } from "../../utils/date";

function Deadline({ complaint, rules, now }) {
  if (!OPEN_STATUSES.includes(complaint.status)) return null;
  const sla = evaluateComplaintSla(complaint, rules, now);
  const ms = sla.remainingTimeMs;
  if (ms == null)
    return <span className="text-xs text-ink-soft">SLA unavailable</span>;
  const minutes = Math.ceil(Math.abs(ms) / 60000);
  const duration =
    minutes < 60
      ? minutes + "m"
      : Math.floor(minutes / 60) + "h " + (minutes % 60) + "m";
  const target =
    sla.remainingAcknowledgementMs != null ? "Acknowledgement" : "Resolution";
  return (
    <p
      className={
        "mt-1 text-xs " +
        (sla.overdue ? "font-semibold text-red-700" : "text-teal")
      }
    >
      {ms < 0
        ? target + " overdue by " + duration
        : (sla.overdue ? "Acknowledgement late · " : "") +
          target +
          " due " +
          (ms === 0 ? "now" : "in " + duration)}
    </p>
  );
}

const paths = {
  assigned: "/staff",
  all: "/staff/tasks",
  unassigned: "/staff/unassigned",
  resolved: "/staff/completed",
};
const headings = {
  assigned: "Active Tasks",
  all: "My Tasks",
  unassigned: "Unassigned Tasks",
  resolved: "Completed Tasks",
};
export default function StaffDashboard({ view: activeView = "assigned" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload, setData } = useAsync(
    () => dashboardApi.getStaffDashboard(),
    [],
  );
  const { data: categoryData, reload: reloadCategories } = useAsync(
    () => adminApi.getCategories(),
    [],
  );
  const categories = categoryData || [];
  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );

  useEffect(() => {
    function handleStorageChange(event) {
      if (event.key === "campuscare_mock_db_v1") {
        reload();
        reloadCategories();
      }
    }
    const handleMockStore = () => {
      reload();
      reloadCategories();
    };
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("campuscare:mock-store", handleMockStore);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("campuscare:mock-store", handleMockStore);
    };
  }, [reload, reloadCategories]);

  const [params, setParams] = useSearchParams();
  const [expanded, setExpanded] = useState(false);
  const statusFilter = params.get("status") || "ALL";
  const categoryFilter = params.get("category") || "ALL";
  const priorityFilter = params.get("priority") || "ALL";
  const filterCount = [statusFilter, categoryFilter, priorityFilter].filter(
    (v) => v !== "ALL",
  ).length;
  const [claimingId, setClaimingId] = useState(null);

  // Action modal state
  const [actionComplaint, setActionComplaint] = useState(null);
  const [actionType, setActionType] = useState(null); // 'status' | 'comment' | 'resolve'
  const [actionNote, setActionNote] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [resolutionEvidence, setResolutionEvidence] = useState([]);
  const [evidenceError, setEvidenceError] = useState("");

  const assigned = data?.assigned || [];
  const assignedOpen = assigned.filter((c) => OPEN_STATUSES.includes(c.status));
  const resolved = assigned.filter((c) =>
    ["RESOLVED", "VERIFIED"].includes(c.status),
  );
  const unassigned = data?.unassigned || [];
  const search = params.get("q") || "";
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [menuId, setMenuId] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (loading || actionComplaint || claimingId || menuId) return;
    function refresh() {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      reload();
      reloadCategories();
    }
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loading, actionComplaint, claimingId, menuId, reload, reloadCategories]);
  useEffect(() => {
    setExpanded(false);
    setPage(1);
    setMenuId(null);
  }, [activeView]);
  const queues = {
    assigned: assignedOpen,
    unassigned,
    resolved,
    all: assigned,
  };
  const viewComplaints = queues[activeView];
  const query = search.trim().toLowerCase();
  const filtered = viewComplaints.filter((c) => {
    if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
    if (
      categoryFilter !== "ALL" &&
      c.categoryId !== categoryFilter &&
      c.category !== categoriesById.get(categoryFilter)?.name
    )
      return false;
    if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
    return (
      !query ||
      [
        c.id,
        c.title,
        c.location,
        c.buildingName,
        c.category,
        c.departmentName,
      ].some((v) => v?.toLowerCase().includes(query))
    );
  });
  const pages = Math.ceil(filtered.length / size);
  const current = Math.min(page, pages) || 1;
  const visible = filtered.slice((current - 1) * size, current * size);
  const target = visible.find((c) => c.id === menuId);
  function chooseQueue(view, status = "ALL") {
    navigate(paths[view] + (status === "ALL" ? "" : "?status=" + status));
    setExpanded(false);
    setPage(1);
  }
  function change(key) {
    return (event) => {
      const next = new URLSearchParams(params);
      const value = event.target.value;
      if (!value || (key !== "q" && value === "ALL")) next.delete(key);
      else next.set(key, value);
      setParams(next, { replace: true });
      setPage(1);
    };
  }
  function runAction(type) {
    setMenuId(null);
    openAction(target, type);
  }

  async function handleClaim(complaint) {
    setClaimingId(complaint.id);
    try {
      const claimed = await complaintApi.claimComplaint(complaint.id);
      setData((current) => {
        if (!current || current.assigned.some((item) => item.id === claimed.id))
          return current;

        return {
          ...current,
          assigned: [claimed, ...current.assigned].sort(
            (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
          ),
          unassigned: current.unassigned.filter(
            (item) => item.id !== claimed.id,
          ),
          counts: {
            ...current.counts,
            assigned: current.counts.assigned + 1,
            pending:
              current.counts.pending + (claimed.status === "ASSIGNED" ? 1 : 0),
            unassigned: Math.max(0, current.counts.unassigned - 1),
          },
        };
      });
      toast.success(`${claimed.id} claimed and assigned to you.`);
    } catch (err) {
      toast.error(err.message || "Could not claim this complaint.");
      reload();
    } finally {
      setClaimingId(null);
    }
  }

  async function handleAction() {
    if (
      imageRead.reading ||
      (actionType === "resolve" && resolutionEvidence.length !== 1)
    )
      return;
    if (!actionNote.trim() && actionType !== "status") return;
    setActionLoading(true);
    try {
      if (actionType === "status") {
        await complaintApi.updateStatus(
          actionComplaint.id,
          actionNote,
          "Status updated by staff.",
        );
        toast.success("Status updated.");
      } else if (actionType === "comment") {
        await complaintApi.addComment(actionComplaint.id, actionNote);
        toast.success("Comment added.");
      } else if (actionType === "resolve") {
        await complaintApi.addResolution(
          actionComplaint.id,
          actionNote,
          resolutionEvidence.map((item) => item.dataUrl),
        );
        toast.success("Complaint resolved.");
      }
      setActionComplaint(null);
      setActionNote("");
      setResolutionEvidence([]);
      setEvidenceError("");
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  function openAction(complaint, type) {
    imageRead.cancel();
    setActionComplaint(complaint);
    setActionType(type);
    setActionNote(type === "status" ? "IN_PROGRESS" : "");
    setResolutionEvidence([]);
    setEvidenceError("");
  }

  const imageRead = useImageRead();
  function handleEvidenceChange(event) {
    imageRead.read(
      event,
      (dataUrl, file) => {
        setResolutionEvidence([{ dataUrl, name: file.name }]);
        setEvidenceError("");
      },
      setEvidenceError,
    );
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <SkeletonStats count={5} />
        <SkeletonList rows={5} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-600">
            {error.message || "Failed to load staff complaints."}
          </p>
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </CardBody>
      </Card>
    );
  }

  const { counts } = data;
  const hasFilters = Boolean(search || filterCount);
  const offerUnassigned =
    !hasFilters &&
    activeView !== "unassigned" &&
    activeView !== "resolved" &&
    unassigned.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          activeView === "assigned"
            ? `Welcome, ${user?.name?.split(" ")[0] || "Staff"}`
            : headings[activeView]
        }
        description={
          activeView === "assigned"
            ? "Manage your assigned maintenance tasks."
            : undefined
        }
      />

      {error && (
        <div role="alert" className="text-sm text-ink-soft">
          Showing saved results. Refresh failed.{" "}
          <Button size="sm" variant="ghost" onClick={reload}>
            Retry
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          [
            "Total Assigned",
            counts.assigned,
            "all",
            "ALL",
            ClipboardList,
            "teal",
          ],
          ["Pending", counts.pending, "assigned", "ASSIGNED", Clock, "amber"],
          [
            "In Progress",
            counts.inProgress,
            "assigned",
            "IN_PROGRESS",
            Loader2,
            "blue",
          ],
          [
            "Resolved",
            counts.resolved,
            "resolved",
            "ALL",
            CheckCircle2,
            "green",
          ],
          [
            "Unassigned",
            counts.unassigned,
            "unassigned",
            "ALL",
            AlertTriangle,
            "purple",
          ],
        ].map(([label, count, view, status, Icon, tone]) => (
          <button
            key={label}
            type="button"
            aria-pressed={activeView === view && statusFilter === status}
            className="cursor-pointer rounded-xl aria-pressed:ring-2 aria-pressed:ring-teal aria-pressed:[&>div]:bg-teal-soft text-left [&>div]:h-full hover:[&>div]:border-teal max-sm:[&>div]:flex-col max-sm:[&>div]:items-start max-sm:[&>div]:p-3 max-sm:[&>div]:gap-2"
            onClick={() => chooseQueue(view, status)}
          >
            <StatCard icon={Icon} label={label} value={count} tone={tone} />
          </button>
        ))}
      </div>
      <Card className="@container min-w-0 overflow-hidden">
        <CardHeader
          title={
            (activeView === "assigned" ? headings[activeView] : "Complaints") +
            " (" +
            filtered.length +
            ")"
          }
          action={
            <Button
              size="sm"
              variant="secondary"
              aria-expanded={expanded}
              aria-controls="staff-filters"
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal size={15} />
              Filters{filterCount > 0 ? " (" + filterCount + ")" : ""}
            </Button>
          }
        />
        <CardBody className="space-y-3">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
            />
            <TextInput
              className="pl-9"
              aria-label="Search complaints"
              placeholder="Search by ID, title or location"
              value={search}
              onChange={change("q")}
            />
          </div>
          <div
            id="staff-filters"
            className={
              expanded ? "grid min-w-0 gap-2 sm:grid-cols-3" : "hidden"
            }
          >
            <Select
              value={statusFilter}
              onChange={change("status")}
              aria-label="Filter by status"
            >
              <option value="ALL">All statuses</option>
              {[
                ...new Set([
                  ...viewComplaints.map((c) => c.status),
                  ...(statusFilter === "ALL" ? [] : [statusFilter]),
                ]),
              ].map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s] || s}
                </option>
              ))}
            </Select>
            <Select
              value={categoryFilter}
              onChange={change("category")}
              aria-label="Filter by category"
            >
              <option value="ALL">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              value={priorityFilter}
              onChange={change("priority")}
              aria-label="Filter by priority"
            >
              <option value="ALL">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </Select>
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => chooseQueue(activeView)}
            >
              Clear filters
            </Button>
          )}
        </CardBody>
        {!filtered.length ? (
          <EmptyState
            className="rounded-none border-0 border-t shadow-none"
            icon={ClipboardList}
            title={
              hasFilters
                ? "No matching tasks"
                : {
                    assigned: "No active tasks assigned",
                    unassigned: "No unassigned tasks",
                    resolved: "No completed tasks yet",
                    all: "No tasks assigned yet",
                  }[activeView]
            }
            message={
              hasFilters
                ? "Try changing your search or filters."
                : offerUnassigned
                  ? "Your department has tasks available to claim."
                  : activeView === "resolved"
                    ? "Resolved and verified tasks will appear here."
                    : "New tasks will appear here automatically."
            }
            action={
              offerUnassigned && (
                <Button size="sm" onClick={() => chooseQueue("unassigned")}>
                  View unassigned tasks
                </Button>
              )
            }
          />
        ) : (
          <>
            <table className="block w-full table-fixed text-left text-xs text-ink-soft @min-[690px]:table">
              <thead className="hidden bg-cream @min-[690px]:table-header-group">
                <tr>
                  <th className="px-4 py-3">Complaint</th>
                  <th className="w-[22%]">Location</th>
                  <th className="w-24">Priority</th>
                  <th className="w-32">Status</th>
                  <th className="w-20 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-line @min-[690px]:table-row-group">
                {visible.map((c) => (
                  <tr
                    key={c.id}
                    className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-line p-4 hover:bg-cream/60 @min-[690px]:table-row [overflow-wrap:anywhere]"
                    onClick={(e) => {
                      if (!e.target.closest("button"))
                        navigate(
                          "/staff/complaints/" + encodeURIComponent(c.id),
                        );
                    }}
                  >
                    <td className="min-w-0 @min-[690px]:p-4">
                      <button
                        className="block cursor-pointer text-left"
                        aria-label={"Open details for " + c.id}
                        onClick={() =>
                          navigate(
                            "/staff/complaints/" + encodeURIComponent(c.id),
                          )
                        }
                      >
                        <span className="inline-block rounded-md bg-teal-soft px-2 py-1 font-mono font-semibold text-teal">
                          {c.id}
                        </span>
                        <span className="my-1 block text-sm font-semibold text-ink hover:underline">
                          {c.title}
                        </span>
                      </button>
                      <p>
                        {[c.category, c.departmentName]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p>{formatDate(c.createdAt)}</p>
                      <Deadline complaint={c} rules={data.slaRules} now={now} />
                    </td>
                    <td className="col-span-2 row-start-2 pr-3">
                      {[c.buildingName, c.location]
                        .filter(Boolean)
                        .join(" · ") || "Location unavailable"}
                    </td>
                    <td className="col-start-1 row-start-3">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="col-start-2 row-start-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="col-start-2 row-start-1 self-start text-right @min-[690px]:text-center">
                      {activeView === "unassigned" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={claimingId === c.id}
                          disabled={Boolean(claimingId)}
                          onClick={() => handleClaim(c)}
                        >
                          Claim
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={"Actions for " + c.id}
                          aria-haspopup="dialog"
                          onClick={() => setMenuId(c.id)}
                        >
                          <EllipsisVertical size={17} />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <DirectoryPagination
              noun="complaint"
              total={filtered.length}
              current={current}
              pages={pages}
              size={size}
              setSize={setSize}
              setPage={setPage}
            />
          </>
        )}
      </Card>
      {target && (
        <Modal
          open
          size="sm"
          title={"Complaint " + target.id}
          onClose={() => setMenuId(null)}
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-ink [overflow-wrap:anywhere]">
              {target.title}
            </p>
            <Button
              variant="secondary"
              onClick={() =>
                navigate("/staff/complaints/" + encodeURIComponent(target.id))
              }
            >
              View details
            </Button>
            {STATUS_TRANSITIONS[target.status]?.includes("IN_PROGRESS") && (
              <Button onClick={() => runAction("status")}>Start work</Button>
            )}
            {OPEN_STATUSES.includes(target.status) && (
              <Button variant="secondary" onClick={() => runAction("comment")}>
                Add comment
              </Button>
            )}
            {STATUS_TRANSITIONS[target.status]?.includes("RESOLVED") && (
              <Button onClick={() => runAction("resolve")}>
                Mark resolved
              </Button>
            )}
          </div>
        </Modal>
      )}
      {/* Action Modal */}
      <Modal
        open={Boolean(actionComplaint)}
        onClose={() => {
          imageRead.cancel();
          setActionComplaint(null);
        }}
        title={
          actionType === "status"
            ? "Update Status"
            : actionType === "comment"
              ? "Add Comment"
              : "Resolve Complaint"
        }
        size="sm"
      >
        {actionComplaint && (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">
              <span className="font-medium text-teal">
                {actionComplaint.id}
              </span>{" "}
              — {actionComplaint.title}
            </p>

            {actionType === "status" && (
              <FormField label="New Status" htmlFor="new-status">
                <Select
                  id="new-status"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                >
                  <option value="">Select status…</option>
                  {(STATUS_TRANSITIONS[actionComplaint.status] || [])
                    .filter((s) => s === "IN_PROGRESS")
                    .map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                </Select>
              </FormField>
            )}

            {(actionType === "comment" || actionType === "resolve") && (
              <FormField
                label={actionType === "resolve" ? "Resolution Note" : "Comment"}
                htmlFor="action-note"
                required={actionType === "resolve"}
              >
                <TextArea
                  id="action-note"
                  rows={3}
                  placeholder={
                    actionType === "resolve"
                      ? "Describe what was done to resolve the issue…"
                      : "Write your comment…"
                  }
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  maxLength={1200}
                />
              </FormField>
            )}

            {actionType === "resolve" && (
              <>
                <FormField
                  label="Resolution evidence"
                  htmlFor="resolution-evidence"
                  required
                  helper="One JPEG, PNG or WebP up to 5 MB. Choose another file to replace it."
                  error={evidenceError}
                >
                  <input
                    id="resolution-evidence"
                    type="file"
                    accept={IMAGE_ACCEPT}
                    disabled={imageRead.reading || actionLoading}
                    aria-required="true"
                    onChange={handleEvidenceChange}
                    className="block w-full text-sm text-ink-soft file:mr-3 file:rounded-lg file:border-0 file:bg-cream file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink hover:file:bg-cream-dark"
                  />
                </FormField>
                {imageRead.reading && <p role="status">Reading evidence...</p>}
                {resolutionEvidence.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {resolutionEvidence.map((item, index) => (
                      <div key={`${item.name}-${index}`} className="relative">
                        <img
                          src={item.dataUrl}
                          alt={`Resolution evidence preview ${index + 1}`}
                          className="h-28 w-full rounded-lg border border-line object-cover"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute right-1 top-1 bg-white/90"
                          disabled={imageRead.reading || actionLoading}
                          onClick={() => {
                            setResolutionEvidence([]);
                            setEvidenceError("");
                          }}
                          aria-label={`Remove ${item.name}`}
                        >
                          ×
                        </Button>
                        <p className="mt-1 truncate text-xs text-ink-soft">
                          {item.name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setActionComplaint(null)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAction}
                loading={actionLoading}
                disabled={
                  actionType === "status"
                    ? !actionNote
                    : actionType === "resolve"
                      ? imageRead.reading ||
                        actionNote.trim().length < 5 ||
                        resolutionEvidence.length === 0 ||
                        Boolean(evidenceError)
                      : !actionNote.trim()
                }
              >
                {actionType === "resolve" ? "Mark Resolved" : "Save"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
