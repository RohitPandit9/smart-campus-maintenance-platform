import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ClipboardList,
  Copy,
  Eye,
  Search,
  UserCheck,
  ChevronDown,
  EllipsisVertical,
  AlertTriangle,
  SlidersHorizontal,
  Clock3,
  CircleCheck,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";
import complaintApi from "../../services/api/complaintApi";
import adminApi from "../../services/api/adminApi";
import useComplaintPage from "../../hooks/useComplaintPage";
import useAsync from "../../hooks/useAsync";
import {
  COMPLAINT_STATUSES,
  OPEN_STATUSES,
  PRIORITIES,
  STATUS_LABELS,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  ROLES,
} from "../../constants";
import { formatDate } from "../../utils/date";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody } from "../../components/ui/Card.jsx";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import {
  TextInput,
  Select,
  FormField,
} from "../../components/ui/FormField.jsx";
import DirectoryPagination from "../../components/ui/DirectoryPagination";
import dashboardApi from "../../services/api/dashboardApi";
import { evaluateComplaintSla } from "../../utils/sla";
import { SkeletonList } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Modal from "../../components/ui/Modal.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";

export default function ComplaintManagement() {
  const navigate = useNavigate();

  const {
    data: staffData,
    loading: staffLoading,
    error: staffError,
    reload: reloadStaff,
  } = useAsync(() => adminApi.getStaff(), []);
  const {
    data: usersData,
    loading: usersLoading,
    error: usersError,
    reload: reloadUsers,
  } = useAsync(() => adminApi.getUsers(), []);
  const {
    data: departmentsData,
    loading: departmentsLoading,
    error: departmentsError,
    reload: reloadDepartments,
  } = useAsync(() => adminApi.getDepartments(), []);
  const {
    data: buildingsData,
    loading: buildingsLoading,
    error: buildingsError,
    reload: reloadBuildings,
  } = useAsync(() => adminApi.getBuildings(), []);
  const {
    data: categoriesData,
    loading: categoriesLoading,
    error: categoriesError,
    reload: reloadCategories,
  } = useAsync(() => adminApi.getCategories(), []);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [params, setParams] = useSearchParams();
  const [buildingFilter, setBuildingFilter] = useState(
    params.get("buildingId") || "ALL",
  );
  const [sortBy, setSortBy] = useState("date-newest");
  const [size, setSize] = useState(10);
  const [expanded, setExpanded] = useState(params.has("buildingId"));
  const [actionId, setActionId] = useState(null);
  const {
    data: report,
    error: reportError,
    reload: refreshReport,
  } = useAsync(() => dashboardApi.getAdminDashboard({}), []);
  const {
    data: rules,
    error: rulesError,
    reload: refreshRules,
  } = useAsync(() => adminApi.getSlaRules(), []);
  const counts = report?.counts;
  const filters = [
    statusFilter,
    categoryFilter,
    departmentFilter,
    priorityFilter,
    buildingFilter,
  ].filter((v) => v !== "ALL").length;
  function clearFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setPriorityFilter("ALL");
    setDepartmentFilter("ALL");
    setBuildingFilter("ALL");
    setPage(1);
    if (params.has("buildingId")) {
      const next = new URLSearchParams(params);
      next.delete("buildingId");
      setParams(next, { replace: true });
    }
  }
  const [page, setPage] = useState(1);
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignStaffId, setAssignStaffId] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);
  const [confirmReassignment, setConfirmReassignment] = useState(false);
  const [priorityLoadingId, setPriorityLoadingId] = useState(null);

  const staff = staffData || [];
  const users = usersData || [];
  const departments = departmentsData || [];
  const buildings = buildingsData || [];
  const categories = categoriesData || [];
  const staffById = useMemo(
    () => new Map(staff.map((person) => [person.id, person])),
    [staff],
  );
  const usersById = useMemo(
    () => new Map(users.map((person) => [person.id, person])),
    [users],
  );
  const departmentsById = useMemo(
    () => new Map(departments.map((department) => [department.id, department])),
    [departments],
  );
  const buildingsById = useMemo(
    () => new Map(buildings.map((building) => [building.id, building])),
    [buildings],
  );
  const categoriesById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );

  const {
    rows: paged,
    pageCount,
    total,
    assignmentCounts,
    loading,
    error,
    reload: reloadPage,
  } = useComplaintPage({
    page,
    size,
    setPage,
    search,
    status: statusFilter,
    categoryId: categoryFilter,
    priority: priorityFilter,
    departmentId: departmentFilter,
    buildingId: buildingFilter,
    sort: sortBy,
  });
  const action = paged.find((c) => c.id === actionId);
  const reload = useCallback(() => {
    reloadPage();
    refreshReport();
    refreshRules();
  }, [reloadPage, refreshReport, refreshRules]);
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
  const referenceDataLoading =
    staffLoading ||
    usersLoading ||
    departmentsLoading ||
    buildingsLoading ||
    categoriesLoading;
  const referenceDataError =
    staffError ||
    usersError ||
    departmentsError ||
    buildingsError ||
    categoriesError;

  function resetPage(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
    };
  }

  function openAssignModal(complaint) {
    setAssignTarget(complaint);
    setAssignStaffId(complaint.assignedTo || "");
    setConfirmReassignment(false);
  }

  function closeAssignModal() {
    if (assignLoading) return;
    setAssignTarget(null);
    setConfirmReassignment(false);
  }

  async function saveAssignment() {
    if (!assignTarget || !assignStaffId) {
      toast.error("Please select an available staff member.");
      return;
    }

    const selectedStaff = staffById.get(assignStaffId);
    if (
      !selectedStaff ||
      selectedStaff.role !== ROLES.STAFF ||
      !selectedStaff.active
    ) {
      toast.error("Select an active staff member.");
      return;
    }

    setAssignLoading(true);
    try {
      await complaintApi.assignComplaint(
        assignTarget.id,
        selectedStaff.id,
        selectedStaff.departmentId,
      );
      reload();
      toast.success(
        assignTarget.assignedTo
          ? `Complaint reassigned to ${selectedStaff.name}.`
          : `Complaint assigned to ${selectedStaff.name}.`,
      );
      setAssignTarget(null);
      setConfirmReassignment(false);
    } catch (assignError) {
      toast.error(assignError.message || "Could not assign this complaint.");
    } finally {
      setAssignLoading(false);
    }
  }

  function requestAssignment() {
    if (!assignStaffId) {
      toast.error("Please select an available staff member.");
      return;
    }
    if (assignTarget?.assignedTo && assignTarget.assignedTo !== assignStaffId) {
      setConfirmReassignment(true);
      return;
    }
    saveAssignment();
  }

  async function handlePriorityChange(complaint, priority) {
    if (priority === complaint.priority) return;
    setPriorityLoadingId(complaint.id);
    try {
      await complaintApi.updatePriority(complaint.id, priority);
      reload();
      toast.success(`Priority updated to ${PRIORITY_LABELS[priority]}.`);
    } catch (priorityError) {
      toast.error(
        priorityError.message || "Could not update complaint priority.",
      );
    } finally {
      setPriorityLoadingId(null);
    }
  }

  if (referenceDataLoading) return <SkeletonList rows={8} />;

  if (error || referenceDataError) {
    const loadError = error || referenceDataError;
    return (
      <Card>
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-600">
            {loadError.message || "Failed to load complaint management data."}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              reload();
              reloadStaff();
              reloadUsers();
              reloadDepartments();
              reloadBuildings();
              reloadCategories();
            }}
          >
            Try again
          </Button>
        </CardBody>
      </Card>
    );
  }

  const selectedStaff = staffById.get(assignStaffId);
  const targetDepartmentId = assignTarget
    ? assignTarget.departmentId ||
      categoriesById.get(assignTarget.categoryId)?.departmentId
    : null;
  const eligibleStaff = staff.filter(
    (person) =>
      person.role === ROLES.STAFF &&
      person.active &&
      person.departmentId === targetDepartmentId &&
      departmentsById.get(person.departmentId)?.active,
  );
  const currentAssignment = assignTarget
    ? staffById.get(assignTarget.assignedTo)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaint Management"
        description="Campus-wide totals across all complaints."
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          [ClipboardList, "Total", counts?.total, "text-teal"],
          [
            Clock3,
            "Pending",
            counts && counts.submitted + counts.assigned + counts.reopened,
            "text-amber-700",
          ],
          [Loader2, "In progress", counts?.inProgress, "text-blue-700"],
          [
            CircleCheck,
            "Resolved",
            counts && counts.resolved + counts.verified,
            "text-emerald-700",
          ],
          [AlertTriangle, "Overdue", counts?.overdue, "text-red-700"],
        ].map(([Icon, label, value, color]) => (
          <Card key={label} className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-soft">
              <Icon size={16} className={color} />
              {label}
            </div>
            <p className="mt-1 text-2xl font-semibold text-ink">
              {value ?? "—"}
            </p>
          </Card>
        ))}
      </div>
      {(reportError || rulesError) && (
        <div role="alert" className="text-sm text-ink-soft">
          {reportError && "Campus totals unavailable. "}
          {rulesError && "SLA indicators unavailable. "}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              refreshReport();
              refreshRules();
            }}
          >
            Retry
          </Button>
        </div>
      )}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <TextInput
            placeholder="Search ID, title or student…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="pl-9"
            aria-label="Search by complaint ID, title, or student name"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            aria-expanded={expanded}
            aria-controls="complaint-filters"
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal size={15} />
            Filters {filters > 0 && "(" + filters + ")"}
          </Button>
          {(filters > 0 || search) && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
          <p aria-live="polite" className="ml-auto text-xs text-ink-soft">
            {loading
              ? "Loading?"
              : total + " " + (total === 1 ? "complaint" : "complaints")}
          </p>
          <div className="max-w-full w-60">
            <Select
              value={sortBy}
              onChange={resetPage(setSortBy)}
              aria-label="Sort complaints"
            >
              <option value="date-newest">Reported date: newest first</option>
              <option value="date-oldest">Reported date: oldest first</option>
              <option value="priority-high">Priority: highest first</option>
              <option value="priority-low">Priority: lowest first</option>
            </Select>
          </div>
        </div>
        <div
          id="complaint-filters"
          className={
            expanded
              ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
              : "hidden"
          }
        >
          <Select
            value={statusFilter}
            onChange={resetPage(setStatusFilter)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Status</option>
            {COMPLAINT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
          <Select
            value={categoryFilter}
            onChange={resetPage(setCategoryFilter)}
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
            onChange={resetPage(setPriorityFilter)}
            aria-label="Filter by priority"
          >
            <option value="ALL">All Priorities</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </Select>
          <Select
            value={departmentFilter}
            onChange={resetPage(setDepartmentFilter)}
            aria-label="Filter by department"
          >
            <option value="ALL">All Departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
          <Select
            value={buildingFilter}
            onChange={resetPage(setBuildingFilter)}
            aria-label="Filter by building"
          >
            <option value="ALL">All Buildings</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading ? (
        <SkeletonList rows={5} />
      ) : paged.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No complaints found"
          message="Try adjusting your search or filters."
        />
      ) : (
        <Card className="@container min-w-0 overflow-hidden">
          <table className="block w-full table-fixed text-left text-xs text-ink-soft @min-[740px]:table">
            <thead className="hidden bg-cream @min-[740px]:table-header-group">
              <tr className="border-b border-line">
                <th className="px-4 py-3">Complaint</th>
                <th className="w-[15%]">Student</th>
                <th className="w-28">Priority</th>
                <th className="w-32">Status</th>
                <th className="w-[15%]">Assigned staff</th>
                <th className="w-16">Actions</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-line @min-[740px]:table-row-group">
              {paged.map((c) => {
                const reporter =
                  usersById.get(c.reportedBy)?.name || c.reportedBy || "—";
                const staffName =
                  staffById.get(c.assignedTo)?.name ||
                  (c.assignedTo ? "Former staff member" : "Unassigned");
                const department =
                  departmentsById.get(c.departmentId)?.name || c.departmentName;
                const building =
                  c.buildingName ||
                  buildingsById.get(c.buildingId)?.name ||
                  c.buildingId;
                const overdue = rules && evaluateComplaintSla(c, rules).overdue;
                return (
                  <tr
                    key={c.id}
                    className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 hover:bg-cream/60 @min-[740px]:table-row [overflow-wrap:anywhere]"
                    onClick={(event) => {
                      if (!event.target.closest("button, label, select")) {
                        navigate(
                          "/admin/complaints/" + encodeURIComponent(c.id),
                        );
                      }
                    }}
                  >
                    <td className="col-start-1 row-start-1 min-w-0 @min-[740px]:p-4">
                      <div className="mb-1 flex items-center gap-1">
                        <span className="rounded-md bg-teal-soft px-2 py-1 font-mono text-xs font-semibold text-teal">
                          {c.id}
                        </span>
                        <button
                          type="button"
                          className="shrink-0 cursor-pointer rounded-md p-1.5 text-ink-soft hover:bg-teal-soft hover:text-teal"
                          aria-label={"Copy complaint ID " + c.id}
                          title="Copy complaint ID"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(c.id);
                              toast.success("Complaint ID copied");
                            } catch {
                              toast.error(
                                "Could not copy. Select the ID and copy it manually.",
                              );
                            }
                          }}
                        >
                          <Copy size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="block w-full cursor-pointer text-left"
                        aria-label={"Open details for " + c.id}
                        onClick={() =>
                          navigate(
                            "/admin/complaints/" + encodeURIComponent(c.id),
                          )
                        }
                      >
                        <span className="block text-sm font-semibold text-ink hover:underline">
                          {c.title}
                        </span>
                      </button>
                      <p className="mt-1">
                        {[c.category, department].filter(Boolean).join(" · ")}
                      </p>
                      <p>
                        {[building, c.location].filter(Boolean).join(" · ")}
                      </p>
                      <p className="mt-1 text-xs">{formatDate(c.createdAt)}</p>
                    </td>
                    <td className="col-span-2 row-start-3 pr-2">
                      <span className="font-semibold @min-[740px]:hidden">
                        Student ?{" "}
                      </span>
                      {reporter}
                    </td>
                    <td className="col-start-1 row-start-2">
                      <label
                        className={
                          "relative inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium focus-within:ring-2 focus-within:ring-teal " +
                          PRIORITY_COLORS[c.priority]
                        }
                      >
                        {PRIORITY_LABELS[c.priority]}
                        {c.status !== "WITHDRAWN" && <ChevronDown size={13} />}
                        <select
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                          value={c.priority}
                          disabled={
                            c.status === "WITHDRAWN" ||
                            priorityLoadingId !== null
                          }
                          aria-label={"Set priority for " + c.id}
                          onChange={(e) =>
                            handlePriorityChange(c, e.target.value)
                          }
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {PRIORITY_LABELS[p]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </td>
                    <td className="col-start-2 row-start-2">
                      <StatusBadge status={c.status} />
                      {overdue && (
                        <span className="mt-1 flex items-center gap-1 font-semibold text-red-700">
                          <AlertTriangle size={13} />
                          Overdue
                        </span>
                      )}
                    </td>
                    <td className="col-span-2 row-start-4 pr-2">
                      <span className="font-semibold @min-[740px]:hidden">
                        Assigned staff ?{" "}
                      </span>
                      {staffName}
                    </td>
                    <td className="col-start-2 row-start-1 self-start text-right @min-[740px]:text-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-haspopup="dialog"
                        aria-label={"Actions for " + c.id}
                        onClick={() => setActionId(c.id)}
                      >
                        <EllipsisVertical size={17} />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <DirectoryPagination
            noun="complaint"
            current={page}
            pages={pageCount}
            total={total}
            size={size}
            setSize={setSize}
            setPage={setPage}
          />
        </Card>
      )}
      {action && (
        <Modal
          open
          onClose={() => setActionId(null)}
          size="sm"
          title={"Complaint " + action.id}
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">
              {action.title}
            </p>
            <Button
              variant="secondary"
              onClick={() =>
                navigate("/admin/complaints/" + encodeURIComponent(action.id))
              }
            >
              <Eye size={16} />
              View details
            </Button>
            <Button
              disabled={!OPEN_STATUSES.includes(action.status)}
              onClick={() => {
                setActionId(null);
                openAssignModal(action);
              }}
            >
              <UserCheck size={16} />
              {action.assignedTo ? "Reassign staff" : "Assign staff"}
            </Button>
            {!OPEN_STATUSES.includes(action.status) && (
              <p className="text-xs text-ink-soft">
                Only open complaints can be assigned.
              </p>
            )}
          </div>
        </Modal>
      )}
      <Modal
        open={Boolean(assignTarget)}
        onClose={closeAssignModal}
        title={`${assignTarget?.assignedTo ? "Reassign" : "Assign"} ${assignTarget?.id || ""}`}
        size="sm"
      >
        {assignTarget && (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">
                {assignTarget.title}
              </p>
              <p className="text-xs text-ink-soft">
                Department:{" "}
                {departmentsById.get(targetDepartmentId)?.name ||
                  "Any department"}
              </p>
              {currentAssignment && (
                <p className="text-xs text-ink-soft">
                  Currently assigned to {currentAssignment.name}
                  {currentAssignment.active ? "" : " (inactive)"}.
                </p>
              )}
            </div>
            <FormField
              label="Available staff"
              htmlFor="assign-staff"
              required
              helper="Each option shows the staff member's department and current complaint workload."
            >
              <Select
                id="assign-staff"
                value={assignStaffId}
                onChange={(event) => setAssignStaffId(event.target.value)}
              >
                {currentAssignment && !currentAssignment.active && (
                  <option value={currentAssignment.id} disabled>
                    {currentAssignment.name} — inactive
                  </option>
                )}
                <option value="">Select staff…</option>
                {eligibleStaff.map((person) => {
                  const departmentName =
                    departmentsById.get(person.departmentId)?.name ||
                    "No department";
                  const assignedCount = assignmentCounts[person.id] ?? 0;
                  return (
                    <option key={person.id} value={person.id}>
                      {person.name} — {departmentName} · {assignedCount}{" "}
                      assigned
                    </option>
                  );
                })}
              </Select>
            </FormField>
            {eligibleStaff.length === 0 && (
              <p className="text-sm text-amber-700" role="status">
                No active staff are available for this complaint's department.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={closeAssignModal}
                disabled={assignLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={requestAssignment}
                loading={assignLoading}
                disabled={
                  !selectedStaff ||
                  !selectedStaff.active ||
                  selectedStaff.id === assignTarget.assignedTo
                }
              >
                {assignTarget.assignedTo ? "Reassign" : "Assign"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmReassignment}
        onClose={() => {
          if (!assignLoading) setConfirmReassignment(false);
        }}
        onConfirm={saveAssignment}
        title="Confirm reassignment"
        message={`Reassign ${assignTarget?.id || "this complaint"} from ${
          currentAssignment?.name || "the current staff member"
        } to ${selectedStaff?.name || "the selected staff member"}?`}
        confirmLabel="Confirm reassignment"
        loading={assignLoading}
      />
    </div>
  );
}
