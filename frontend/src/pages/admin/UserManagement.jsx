import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  UserPlus,
  Pencil,
  Power,
  Users,
  GraduationCap,
  BriefcaseBusiness,
  ShieldCheck,
  EllipsisVertical,
} from "lucide-react";
import toast from "react-hot-toast";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import { ROLES } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import { formatDate } from "../../utils/date";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import {
  TextInput,
  Select,
  FormField,
} from "../../components/ui/FormField.jsx";
import DirectoryPagination from "../../components/ui/DirectoryPagination";
import StatCard from "../../components/ui/StatCard";
import { SkeletonList } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Modal from "../../components/ui/Modal.jsx";
import Avatar from "../../components/ui/Avatar.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";

const ROLE_COLORS = {
  STUDENT: "bg-blue-50 text-blue-700 border-blue-200",
  STAFF: "bg-amber-50 text-amber-700 border-amber-200",
  ADMIN: "bg-purple-50 text-purple-700 border-purple-200",
};

const EMPTY_FORM = {
  name: "",
  email: "",
  password: "",
  role: ROLES.STUDENT,
  studentId: "",
  course: "",
  departmentId: "",
  designation: "",
  phone: "",
};

function registrationTime(user) {
  const timestamp = user.createdAt
    ? new Date(user.createdAt).getTime()
    : Number.NaN;
  return Number.isNaN(timestamp) ? null : timestamp;
}

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const {
    data: users,
    loading,
    error,
    reload,
  } = useAsync(() => adminApi.getUsers(), []);
  const {
    data: departments,
    loading: departmentsLoading,
    error: departmentsError,
    reload: reloadDepartments,
  } = useAsync(() => adminApi.getDepartments(), []);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("name-asc");
  const [size, setSize] = useState(10);
  const [panel, setPanel] = useState(null);
  const selected = users?.find((person) => person.id === panel?.id);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  const [toggleUser, setToggleUser] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);
  const departmentNames = useMemo(
    () =>
      new Map(
        (departments || []).map((department) => [
          department.id,
          department.name,
        ]),
      ),
    [departments],
  );

  useEffect(() => {
    function handleStorageChange(event) {
      if (event.key === "campuscare_mock_db_v1") {
        reload();
        reloadDepartments();
      }
    }
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [reload, reloadDepartments]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = (users || []).filter((person) => {
      if (roleFilter !== "ALL" && person.role !== roleFilter) return false;
      if (
        departmentFilter !== "ALL" &&
        person.departmentId !== departmentFilter
      )
        return false;
      if (statusFilter === "ACTIVE" && !person.active) return false;
      if (statusFilter === "INACTIVE" && person.active) return false;
      if (query) {
        const searchable = [person.name, person.email, person.studentId]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
        if (!searchable) return false;
      }
      return true;
    });

    return filtered.sort((first, second) => {
      if (sortBy.startsWith("name-")) {
        const difference = (first.name || "").localeCompare(
          second.name || "",
          undefined,
          {
            sensitivity: "base",
          },
        );
        return sortBy === "name-desc" ? -difference : difference;
      }

      const firstTime = registrationTime(first);
      const secondTime = registrationTime(second);
      if (firstTime === null) return secondTime === null ? 0 : 1;
      if (secondTime === null) return -1;
      return sortBy === "date-oldest"
        ? firstTime - secondTime
        : secondTime - firstTime;
    });
  }, [users, search, roleFilter, departmentFilter, statusFilter, sortBy]);

  const pageCount = Math.ceil(filteredUsers.length / size);
  const currentPage = Math.max(1, Math.min(page, pageCount || 1));
  const pagedUsers = filteredUsers.slice(
    (currentPage - 1) * size,
    currentPage * size,
  );

  function resetPage(setter) {
    return (event) => {
      setter(event.target.value);
      setPage(1);
    };
  }

  function openAdd() {
    setEditingUser(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setModalOpen(true);
  }

  useEffect(() => {
    if (
      params.get("add") !== "1" ||
      loading ||
      departmentsLoading ||
      error ||
      departmentsError
    )
      return;
    openAdd();
    const next = new URLSearchParams(params);
    next.delete("add");
    setParams(next, { replace: true });
  }, [params, setParams, loading, departmentsLoading, error, departmentsError]);

  function openEdit(person) {
    setEditingUser(person);
    setForm({
      name: person.name || "",
      email: person.email || "",
      password: "",
      role: person.role,
      studentId: person.studentId || "",
      course: person.course || "",
      departmentId: person.departmentId || "",
      designation: person.designation || "",
      phone: person.phone || "",
    });
    setFormErrors({});
    setModalOpen(true);
  }

  function updateForm(field, value) {
    setForm((previous) => {
      if (field !== "role") return { ...previous, [field]: value };
      return {
        ...previous,
        role: value,
        studentId: value === ROLES.STUDENT ? previous.studentId : "",
        course: value === ROLES.STUDENT ? previous.course : "",
        departmentId: value === ROLES.STAFF ? previous.departmentId : "",
        designation: value === ROLES.STAFF ? previous.designation : "",
      };
    });
    setFormErrors((previous) => ({ ...previous, [field]: "" }));
  }

  function validateForm() {
    const errors = {};
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const studentId = form.studentId.trim();
    const allowedRoles = Object.values(ROLES);

    if (!name) errors.name = "Name is required.";
    if (!email) errors.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter a valid email address.";
    } else if (
      (users || []).some(
        (person) =>
          person.email.toLowerCase() === email && person.id !== editingUser?.id,
      )
    ) {
      errors.email = "A user with this email already exists.";
    }

    // Backend AdminUserCreate requires password (@Size 8..72); edit uses AdminUserPatch (no password).
    if (!editingUser) {
      if (!form.password) errors.password = "Password is required.";
      else if (form.password.length < 8 || form.password.length > 72) {
        errors.password = "Password must be between 8 and 72 characters.";
      }
    }

    if (!allowedRoles.includes(form.role)) errors.role = "Select a valid role.";
    if (form.role === ROLES.STUDENT && studentId) {
      const duplicateStudentId = (users || []).some(
        (person) =>
          person.role === ROLES.STUDENT &&
          String(person.studentId || "")
            .trim()
            .toLowerCase() === studentId.toLowerCase() &&
          person.id !== editingUser?.id,
      );
      if (duplicateStudentId)
        errors.studentId = "This Student ID is already in use.";
    }
    if (form.role === ROLES.STAFF) {
      const validDepartment = (departments || []).some(
        (department) =>
          department.id === form.departmentId && department.active,
      );
      if (!form.departmentId)
        errors.departmentId = "Select a department for Staff.";
      else if (!validDepartment)
        errors.departmentId = "Select an active department.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!validateForm()) {
      toast.error("Please correct the highlighted fields.");
      return;
    }

    const { password, ...formWithoutPassword } = form;
    const payload = {
      ...formWithoutPassword,
      ...(editingUser ? {} : { password }),
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      studentId: form.role === ROLES.STUDENT ? form.studentId.trim() : "",
      departmentId: form.role === ROLES.STAFF ? form.departmentId : "",
    };

    setFormLoading(true);
    try {
      if (editingUser) {
        await adminApi.updateUser(editingUser.id, payload);
        toast.success("User updated.");
      } else {
        await adminApi.createUser(payload);
        toast.success("User created.");
      }
      setModalOpen(false);
      reload();
      reloadDepartments();
    } catch (saveError) {
      toast.error(saveError.message || "Could not save this user.");
    } finally {
      setFormLoading(false);
    }
  }

  async function handleToggle() {
    if (!toggleUser) return;
    setToggleLoading(true);
    try {
      await adminApi.toggleUserActive(toggleUser.id);
      toast.success(
        toggleUser.active ? "User deactivated." : "User activated.",
      );
      setToggleUser(null);
      reload();
      reloadDepartments();
    } catch (toggleError) {
      toast.error(toggleError.message || "Could not update account status.");
    } finally {
      setToggleLoading(false);
    }
  }

  if (loading || departmentsLoading) return <SkeletonList rows={6} />;
  if (error || departmentsError) {
    return (
      <div className="space-y-3" role="alert">
        <p className="text-sm text-red-600">
          {error?.message ||
            departmentsError?.message ||
            "Could not load user management data."}
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            reload();
            reloadDepartments();
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <PageHeader
        title="User Management"
        description="Manage campus accounts, roles and department assignments."
        actions={
          <Button onClick={openAdd}>
            <UserPlus className="h-4 w-4" /> Add User
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 max-sm:[&>div]:flex-col max-sm:[&>div]:items-start max-sm:[&>div]:gap-2 max-sm:[&>div]:p-3 xl:grid-cols-4">
        <StatCard icon={Users} label="Total users" value={users?.length ?? 0} />
        <StatCard
          icon={GraduationCap}
          label="Students"
          tone="blue"
          value={users?.filter((u) => u.role === ROLES.STUDENT).length ?? 0}
        />
        <StatCard
          icon={BriefcaseBusiness}
          label="Staff"
          tone="amber"
          value={users?.filter((u) => u.role === ROLES.STAFF).length ?? 0}
        />
        <StatCard
          icon={ShieldCheck}
          label="Admins"
          tone="purple"
          value={users?.filter((u) => u.role === ROLES.ADMIN).length ?? 0}
        />
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 grow basis-60">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <TextInput
              placeholder="Search name, email or Student ID"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="pl-9"
              aria-label="Search users by name, email, or Student ID"
            />
          </div>
          {(search ||
            roleFilter !== "ALL" ||
            statusFilter !== "ALL" ||
            departmentFilter !== "ALL") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setRoleFilter("ALL");
                setDepartmentFilter("ALL");
                setStatusFilter("ALL");
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Select
            value={roleFilter}
            onChange={resetPage(setRoleFilter)}
            aria-label="Filter by role"
          >
            <option value="ALL">All Roles</option>
            <option value={ROLES.STUDENT}>Student</option>
            <option value={ROLES.STAFF}>Staff</option>
            <option value={ROLES.ADMIN}>Admin</option>
          </Select>
          <Select
            value={departmentFilter}
            onChange={resetPage(setDepartmentFilter)}
            aria-label="Filter by department"
          >
            <option value="ALL">All Departments</option>
            {(departments || []).map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={resetPage(setStatusFilter)}
            aria-label="Filter by account status"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
          <Select
            value={sortBy}
            onChange={resetPage(setSortBy)}
            aria-label="Sort users"
          >
            <option value="name-asc">Name: A to Z</option>
            <option value="name-desc">Name: Z to A</option>
            <option value="date-newest">Registration: Newest</option>
            <option value="date-oldest">Registration: Oldest</option>
          </Select>
        </div>
      </div>

      {filteredUsers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users found"
          message="Try adjusting your search or filters."
        />
      ) : (
        <Card className="min-w-0 overflow-hidden">
          <div className="@container">
            <table className="block w-full table-fixed text-left text-xs text-ink-soft @min-[720px]:table">
              <thead className="hidden bg-cream @min-[720px]:table-header-group">
                <tr className="border-b border-line">
                  <th className="px-4 py-3">User</th>
                  <th className="w-28">Role</th>
                  <th className="w-[20%]">Department / ID</th>
                  <th className="w-24">Status</th>
                  <th className="w-28">Registered</th>
                  <th className="w-16">Actions</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-line @min-[720px]:table-row-group">
                {pagedUsers.map((person) => (
                  <tr
                    key={person.id}
                    className="grid grid-cols-[1fr_auto] items-center gap-2 p-4 hover:bg-cream/60 @min-[720px]:table-row"
                  >
                    <td className="min-w-0 @min-[720px]:px-4 @min-[720px]:py-3">
                      <button
                        type="button"
                        className="flex w-full cursor-pointer items-center gap-3 text-left"
                        aria-label={"View details for " + person.name}
                        onClick={() =>
                          setPanel({ id: person.id, details: true })
                        }
                      >
                        <Avatar
                          name={person.name}
                          src={person.profilePhoto}
                          size="sm"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink hover:text-teal">
                            {person.name}
                          </span>
                          <span className="block truncate">{person.email}</span>
                        </span>
                      </button>
                    </td>
                    <td className="col-start-1 row-start-2">
                      <Badge className={ROLE_COLORS[person.role]}>
                        {person.role}
                      </Badge>
                    </td>
                    <td className="col-span-2 row-start-3 pr-2 [overflow-wrap:anywhere]">
                      {person.role === ROLES.STUDENT ? (
                        <>
                          <span className="@min-[720px]:hidden">
                            Student ID ·{" "}
                          </span>
                          {person.studentId || "Not available"}
                        </>
                      ) : person.departmentId ? (
                        departmentNames.get(person.departmentId) ||
                        "Not available"
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="col-start-2 row-start-2">
                      <Badge
                        className={
                          person.active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-line bg-mist text-ink-soft"
                        }
                      >
                        {person.active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="col-span-2 row-start-4">
                      <span className="@min-[720px]:hidden">Registered · </span>
                      {person.createdAt
                        ? formatDate(person.createdAt)
                        : "Not available"}
                    </td>
                    <td className="col-start-2 row-start-1 text-right @min-[720px]:text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={"Actions for " + person.name}
                        aria-haspopup="dialog"
                        onClick={() => setPanel({ id: person.id })}
                      >
                        <EllipsisVertical size={17} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DirectoryPagination
            noun="user"
            total={filteredUsers.length}
            current={currentPage}
            pages={pageCount}
            size={size}
            setSize={setSize}
            setPage={setPage}
          />
        </Card>
      )}
      {selected && (
        <Modal
          open
          onClose={() => setPanel(null)}
          title={panel.details ? "User details" : "User actions"}
          size="sm"
        >
          <div className="space-y-4 text-sm text-ink-soft">
            <div className="flex items-center gap-3">
              <Avatar name={selected.name} src={selected.profilePhoto} />
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <strong className="text-ink">{selected.name}</strong>
                <p>{selected.email}</p>
              </div>
            </div>
            {panel.details && (
              <dl className="divide-y divide-line">
                {[
                  ["Role", selected.role],
                  ["Status", selected.active ? "Active" : "Inactive"],
                  ["Phone", selected.phone],
                  ...(selected.role === ROLES.STUDENT
                    ? [
                        ["Student ID", selected.studentId],
                        ["Course", selected.course],
                      ]
                    : []),
                  ...(selected.role === ROLES.STAFF || selected.departmentId
                    ? [
                        [
                          "Department",
                          departmentNames.get(selected.departmentId),
                        ],
                        ["Designation", selected.designation],
                      ]
                    : []),
                  [
                    "Registered",
                    selected.createdAt && formatDate(selected.createdAt),
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-2">
                    <dt className="shrink-0">{label}</dt>
                    <dd className="text-right font-medium text-ink [overflow-wrap:anywhere]">
                      {value || "Not available"}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="flex flex-col gap-2">
              {!panel.details && (
                <Button
                  variant="secondary"
                  onClick={() => setPanel({ ...panel, details: true })}
                >
                  View details
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setPanel(null);
                  openEdit(selected);
                }}
              >
                <Pencil size={15} />
                Edit user
              </Button>
              {!panel.details && (
                <Button
                  variant="ghost"
                  disabled={
                    selected.id === currentUser?.id &&
                    selected.role === ROLES.ADMIN
                  }
                  className={
                    selected.active ? "text-red-600" : "text-emerald-700"
                  }
                  onClick={() => {
                    setPanel(null);
                    setToggleUser(selected);
                  }}
                >
                  <Power size={15} />
                  {selected.active ? "Deactivate" : "Activate"}
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}
      <Modal
        open={modalOpen}
        onClose={() => !formLoading && setModalOpen(false)}
        title={editingUser ? "Edit User" : "Add User"}
        size="md"
      >
        <form className="space-y-4" onSubmit={handleSave} noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Full Name"
              htmlFor="u-name"
              required
              error={formErrors.name}
            >
              <TextInput
                id="u-name"
                value={form.name}
                onChange={(event) => updateForm("name", event.target.value)}
                error={formErrors.name}
                autoComplete="name"
              />
            </FormField>
            <FormField
              label="Email"
              htmlFor="u-email"
              required
              error={formErrors.email}
            >
              <TextInput
                id="u-email"
                type="email"
                value={form.email}
                onChange={(event) => updateForm("email", event.target.value)}
                error={formErrors.email}
                autoComplete="email"
              />
            </FormField>
            {!editingUser && (
              <FormField
                label="Password"
                htmlFor="u-password"
                required
                error={formErrors.password}
              >
                <TextInput
                  id="u-password"
                  type="password"
                  value={form.password}
                  onChange={(event) =>
                    updateForm("password", event.target.value)
                  }
                  error={formErrors.password}
                  autoComplete="new-password"
                />
              </FormField>
            )}
            <FormField
              label="Role"
              htmlFor="u-role"
              required
              error={formErrors.role}
            >
              <Select
                id="u-role"
                value={form.role}
                onChange={(event) => updateForm("role", event.target.value)}
                error={formErrors.role}
              >
                <option value={ROLES.STUDENT}>Student</option>
                <option value={ROLES.STAFF}>Staff</option>
                <option value={ROLES.ADMIN}>Admin</option>
              </Select>
            </FormField>
            <FormField label="Phone" htmlFor="u-phone">
              <TextInput
                id="u-phone"
                value={form.phone}
                onChange={(event) => updateForm("phone", event.target.value)}
                autoComplete="tel"
              />
            </FormField>
            {form.role === ROLES.STUDENT && (
              <>
                <FormField
                  label="Student ID"
                  htmlFor="u-student-id"
                  error={formErrors.studentId}
                  helper="Optional; must be unique when provided."
                >
                  <TextInput
                    id="u-student-id"
                    value={form.studentId}
                    onChange={(event) =>
                      updateForm("studentId", event.target.value)
                    }
                    error={formErrors.studentId}
                  />
                </FormField>
                <FormField label="Course" htmlFor="u-course">
                  <TextInput
                    id="u-course"
                    value={form.course}
                    onChange={(event) =>
                      updateForm("course", event.target.value)
                    }
                  />
                </FormField>
              </>
            )}
            {form.role === ROLES.STAFF && (
              <>
                <FormField
                  label="Department"
                  htmlFor="u-department"
                  required
                  error={formErrors.departmentId}
                >
                  <Select
                    id="u-department"
                    value={form.departmentId}
                    onChange={(event) =>
                      updateForm("departmentId", event.target.value)
                    }
                    error={formErrors.departmentId}
                  >
                    <option value="">Select a department</option>
                    {editingUser &&
                      !(departments || []).some(
                        (department) =>
                          department.id === editingUser.departmentId &&
                          department.active,
                      ) && (
                        <option value={editingUser.departmentId}>
                          {departments?.find(
                            (department) =>
                              department.id === editingUser.departmentId,
                          )?.name || "Current department"}{" "}
                          (inactive)
                        </option>
                      )}
                    {(departments || [])
                      .filter((department) => department.active)
                      .map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                  </Select>
                </FormField>
                <FormField label="Designation" htmlFor="u-designation">
                  <TextInput
                    id="u-designation"
                    value={form.designation}
                    onChange={(event) =>
                      updateForm("designation", event.target.value)
                    }
                  />
                </FormField>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={formLoading}>
              {editingUser ? "Save Changes" : "Create User"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleUser)}
        onClose={() => !toggleLoading && setToggleUser(null)}
        onConfirm={handleToggle}
        title={toggleUser?.active ? "Deactivate User" : "Activate User"}
        message={`${toggleUser?.active ? "Deactivate" : "Activate"} ${toggleUser?.name}? They will ${toggleUser?.active ? "lose" : "regain"} access to the platform.`}
        confirmLabel={toggleUser?.active ? "Deactivate" : "Activate"}
        danger={toggleUser?.active}
        loading={toggleLoading}
      />
    </div>
  );
}
