import useImageRead, { IMAGE_ACCEPT } from "../../hooks/useImageRead";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Clock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Filter,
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
import { Select } from "../../components/ui/FormField.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import { SkeletonStats, SkeletonList } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { TextArea, FormField } from "../../components/ui/FormField.jsx";
import { formatDate, timeAgo } from "../../utils/date";

const STATUS_FILTERS = ["ALL", ...OPEN_STATUSES, "RESOLVED"];

export default function StaffDashboard() {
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

  const [activeView, setActiveView] = useState("assigned");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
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
  const viewComplaints =
    activeView === "unassigned"
      ? unassigned
      : activeView === "resolved"
        ? resolved
        : assignedOpen;
  const filtered = viewComplaints.filter((c) => {
    if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
    if (
      categoryFilter !== "ALL" &&
      c.categoryId !== categoryFilter &&
      c.category !== categoriesById.get(categoryFilter)?.name
    )
      return false;
    if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
    return true;
  });

  async function handleClaim(complaint) {
    setClaimingId(complaint.id);
    try {
      const claimed = await complaintApi.claimComplaint(complaint.id);
      setData((current) => {
        if (!current || current.assigned.some((item) => item.id === claimed.id))
          return current;

        const priorityDistribution = current.priorityDistribution.map((item) =>
          item.priority === claimed.priority
            ? { ...item, count: item.count + 1 }
            : item,
        );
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
          priorityDistribution,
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
    setActionNote("");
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

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonStats count={5} />
        <SkeletonList rows={5} />
      </div>
    );
  }

  if (error) {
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

  const { counts, priorityDistribution } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name?.split(" ")[0] || "Staff"}`}
        description="Manage your assigned maintenance tasks."
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          icon={ClipboardList}
          label="Assigned"
          value={counts.assigned}
          tone="teal"
        />
        <StatCard
          icon={Loader2}
          label="In Progress"
          value={counts.inProgress}
          tone="amber"
        />
        <StatCard
          icon={Clock}
          label="Pending"
          value={counts.pending}
          tone="blue"
        />
        <StatCard
          icon={CheckCircle2}
          label="Resolved"
          value={counts.resolved}
          tone="green"
        />
        <StatCard
          icon={AlertTriangle}
          label="Unassigned"
          value={counts.unassigned}
          tone="purple"
        />
      </div>

      {/* Complaint views */}
      <Card>
        <CardHeader
          title="Complaints"
          subtitle={`${filtered.length} of ${viewComplaints.length} shown`}
        />

        <CardBody className="space-y-4">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Complaint queues"
          >
            {[
              {
                id: "assigned",
                label: "Assigned to Me",
                count: assignedOpen.length,
              },
              {
                id: "unassigned",
                label: "Unassigned Complaints",
                count: unassigned.length,
              },
              {
                id: "resolved",
                label: "Resolved Complaints",
                count: resolved.length,
              },
            ].map((view) => (
              <Button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={activeView === view.id}
                variant={activeView === view.id ? "primary" : "secondary"}
                onClick={() => {
                  setActiveView(view.id);
                  setStatusFilter("ALL");
                }}
              >
                {view.label} ({view.count})
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {activeView !== "resolved" && (
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 w-auto text-xs"
                aria-label="Filter by status"
              >
                <option value="ALL">All Status</option>
                {STATUS_FILTERS.filter((s) => s !== "ALL").map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s] || s}
                  </option>
                ))}
              </Select>
            )}
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-8 w-auto text-xs"
              aria-label="Filter by category"
            >
              <option value="ALL">All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-8 w-auto text-xs"
              aria-label="Filter by priority"
            >
              <option value="ALL">All Priority</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </Select>
          </div>
        </CardBody>

        {filtered.length === 0 ? (
          <CardBody className="pt-0">
            <EmptyState
              icon={activeView === "resolved" ? CheckCircle2 : ClipboardList}
              title={
                viewComplaints.length === 0
                  ? activeView === "unassigned"
                    ? "No unassigned complaints"
                    : activeView === "resolved"
                      ? "No resolved complaints yet"
                      : "No complaints assigned to you"
                  : "No complaints match your filters"
              }
              message={
                viewComplaints.length === 0
                  ? activeView === "unassigned"
                    ? "New complaints for your department will appear here."
                    : "Complaints in this view will appear here when available."
                  : "Try adjusting the filters."
              }
            />
          </CardBody>
        ) : (
          <TableWrapper>
            <THead
              columns={[
                { key: "id", label: "ID" },
                { key: "title", label: "Title" },
                { key: "category", label: "Category" },
                { key: "department", label: "Department" },
                { key: "location", label: "Location" },
                { key: "priority", label: "Priority" },
                { key: "status", label: "Status" },
                { key: "reported", label: "Reported" },
                ...(activeView === "unassigned" || activeView === "assigned"
                  ? [{ key: "actions", label: "Actions", align: "right" }]
                  : []),
              ]}
            />
            <tbody>
              {filtered.map((c) => (
                <TRow
                  key={c.id}
                  onClick={() => navigate(`/staff/complaints/${c.id}`)}
                >
                  <TCell className="text-xs font-medium text-teal">
                    {c.id}
                  </TCell>
                  <TCell className="max-w-48 truncate font-medium text-ink">
                    {c.title}
                  </TCell>
                  <TCell className="text-xs">{c.category}</TCell>
                  <TCell className="max-w-36 truncate text-xs">
                    {c.departmentName || "—"}
                  </TCell>
                  <TCell className="max-w-40 truncate text-xs">
                    {c.location || "—"}
                  </TCell>
                  <TCell>
                    <PriorityBadge priority={c.priority} />
                  </TCell>
                  <TCell>
                    <StatusBadge status={c.status} />
                  </TCell>
                  <TCell className="whitespace-nowrap text-xs text-ink-soft">
                    {formatDate(c.createdAt)}
                  </TCell>
                  {(activeView === "unassigned" ||
                    activeView === "assigned") && (
                    <TCell align="right">
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {activeView === "unassigned" ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={claimingId === c.id}
                            disabled={Boolean(claimingId)}
                            onClick={() => handleClaim(c)}
                          >
                            Claim
                          </Button>
                        ) : (
                          <>
                            {STATUS_TRANSITIONS[c.status]?.includes(
                              "IN_PROGRESS",
                            ) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openAction(c, "status")}
                                title="Start work"
                              >
                                <Loader2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openAction(c, "comment")}
                              title="Add comment"
                            >
                              <Wrench className="h-3.5 w-3.5" />
                            </Button>
                            {STATUS_TRANSITIONS[c.status]?.includes(
                              "RESOLVED",
                            ) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openAction(c, "resolve")}
                                title="Mark resolved"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </TCell>
                  )}
                </TRow>
              ))}
            </tbody>
          </TableWrapper>
        )}
      </Card>

      {/* Priority distribution */}
      {priorityDistribution &&
        priorityDistribution.some((p) => p.count > 0) && (
          <Card>
            <CardHeader
              title="Priority Distribution"
              subtitle="Your assigned complaints by priority"
            />
            <CardBody>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {priorityDistribution.map((p) => (
                  <div
                    key={p.priority}
                    className="rounded-lg bg-cream p-3 text-center"
                  >
                    <p className="text-2xl font-semibold tabular text-ink">
                      {p.count}
                    </p>
                    <PriorityBadge priority={p.priority} />
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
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
