import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, Eye, Search, UserCheck } from "lucide-react";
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
  ROLES,
} from "../../constants";
import { formatDate } from "../../utils/date";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody } from "../../components/ui/Card.jsx";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badge.jsx";
import {
  TextInput,
  Select,
  FormField,
} from "../../components/ui/FormField.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import Pagination from "../../components/ui/Pagination.jsx";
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
  const [buildingFilter, setBuildingFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("date-newest");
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
    reload,
  } = useComplaintPage({
    page,
    setPage,
    search,
    status: statusFilter,
    categoryId: categoryFilter,
    priority: priorityFilter,
    departmentId: departmentFilter,
    buildingId: buildingFilter,
    sort: sortBy,
  });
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
        description={`${total} total complaints`}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

      {loading ? (
        <SkeletonList rows={5} />
      ) : paged.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No complaints found"
          message="Try adjusting your search or filters."
        />
      ) : (
        <Card>
          <TableWrapper>
            <THead
              columns={[
                { key: "id", label: "ID" },
                { key: "title", label: "Title" },
                { key: "reporter", label: "Student" },
                { key: "category", label: "Category" },
                { key: "department", label: "Department" },
                { key: "location", label: "Location" },
                { key: "building", label: "Building" },
                { key: "priority", label: "Priority" },
                { key: "status", label: "Status" },
                { key: "assigned", label: "Assigned Staff" },
                { key: "date", label: "Reported" },
                { key: "actions", label: "Actions", align: "right" },
              ]}
            />
            <tbody>
              {paged.map((complaint) => {
                const reporter = usersById.get(complaint.reportedBy);
                const assignedStaff = staffById.get(complaint.assignedTo);
                const building = buildingsById.get(complaint.buildingId);
                const canAssign = OPEN_STATUSES.includes(complaint.status);
                return (
                  <TRow
                    key={complaint.id}
                    onClick={() =>
                      navigate(`/admin/complaints/${complaint.id}`)
                    }
                  >
                    <TCell className="text-xs font-medium text-teal">
                      {complaint.id}
                    </TCell>
                    <TCell className="max-w-44 truncate text-sm font-medium text-ink">
                      {complaint.title}
                    </TCell>
                    <TCell className="whitespace-nowrap text-xs">
                      {reporter?.name || complaint.reportedBy || "—"}
                    </TCell>
                    <TCell className="text-xs">{complaint.category}</TCell>
                    <TCell className="max-w-36 truncate text-xs">
                      {departmentsById.get(complaint.departmentId)?.name ||
                        complaint.departmentName ||
                        "—"}
                    </TCell>
                    <TCell className="max-w-40 truncate text-xs">
                      {complaint.location || "—"}
                    </TCell>
                    <TCell className="max-w-36 truncate text-xs">
                      {complaint.buildingName ||
                        building?.name ||
                        complaint.buildingId ||
                        "—"}
                    </TCell>
                    <TCell>
                      <div
                        className="flex items-center gap-2"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <PriorityBadge priority={complaint.priority} />
                        <Select
                          value={complaint.priority}
                          onChange={(event) =>
                            handlePriorityChange(complaint, event.target.value)
                          }
                          disabled={
                            complaint.status === "WITHDRAWN" ||
                            priorityLoadingId === complaint.id
                          }
                          className="min-w-28 px-2 py-1 text-xs"
                          aria-label={`Set priority for ${complaint.id}`}
                        >
                          {PRIORITIES.map((priority) => (
                            <option key={priority} value={priority}>
                              {PRIORITY_LABELS[priority]}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </TCell>
                    <TCell>
                      <StatusBadge status={complaint.status} />
                    </TCell>
                    <TCell className="max-w-36 truncate text-xs">
                      {assignedStaff?.name ||
                        (complaint.assignedTo
                          ? "Former staff member"
                          : "Unassigned")}
                    </TCell>
                    <TCell className="whitespace-nowrap text-xs text-ink-soft/60">
                      {formatDate(complaint.createdAt)}
                    </TCell>
                    <TCell align="right">
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`/admin/complaints/${complaint.id}`)
                          }
                          aria-label={`Open details for ${complaint.id}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!canAssign}
                          onClick={() => openAssignModal(complaint)}
                          aria-label={`${complaint.assignedTo ? "Reassign" : "Assign"} ${complaint.id}`}
                          title={
                            canAssign
                              ? "Assign or reassign staff"
                              : "Only open complaints can be assigned"
                          }
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TCell>
                  </TRow>
                );
              })}
            </tbody>
          </TableWrapper>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
          />
        </Card>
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
