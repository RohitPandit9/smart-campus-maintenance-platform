import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import DepartmentDetails from "./DepartmentDetails.jsx";
import {
  Building2,
  ClipboardList,
  Pencil,
  Plus,
  Search,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody } from "../../components/ui/Card.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import {
  FormField,
  Select,
  TextArea,
  TextInput,
} from "../../components/ui/FormField.jsx";
import { SkeletonList } from "../../components/ui/Skeleton.jsx";
import Modal from "../../components/ui/Modal.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { formatDate } from "../../utils/date";

export default function DepartmentManagement() {
  const { id } = useParams();
  return <DepartmentScreen key={id || "list"} id={id} />;
}

function DepartmentScreen({ id }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const statusFilter = params.get("status") || "ALL";
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (!value || (key === "status" && value === "ALL")) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }
  const {
    data: departments,
    loading,
    error,
    reload,
  } = useAsync(async () => {
    if (!id) return adminApi.getDepartments();
    const item = adminApi.getDepartment
      ? await adminApi.getDepartment(id)
      : (await adminApi.getDepartments()).find((d) => d.id === id);
    if (!item) throw new Error("Department not found");
    return [item];
  }, [id]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [formLoading, setFormLoading] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  useEffect(() => {
    const refresh = () => reload();
    window.addEventListener("storage", refresh);
    window.addEventListener("campuscare:mock-store", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("campuscare:mock-store", refresh);
    };
  }, [reload]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (departments || []).filter((department) => {
      if (normalized && !department.name.toLowerCase().includes(normalized))
        return false;
      if (statusFilter === "ACTIVE" && !department.active) return false;
      if (statusFilter === "INACTIVE" && department.active) return false;
      return true;
    });
  }, [departments, query, statusFilter]);

  function openAdd() {
    setEditing(null);
    setForm({ name: "", description: "" });
    setModalOpen(true);
  }

  function openEdit(department) {
    setEditing(department);
    setForm({
      name: department.name,
      description: department.description || "",
    });
    setModalOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Department name is required.");
      return;
    }
    setFormLoading(true);
    try {
      if (editing) {
        await adminApi.updateDepartment(editing.id, form);
        toast.success("Department updated.");
      } else {
        await adminApi.createDepartment(form);
        toast.success("Department created.");
      }
      setModalOpen(false);
      await reload();
    } catch (saveError) {
      toast.error(saveError.message || "Could not save the department.");
    } finally {
      setFormLoading(false);
    }
  }

  async function handleToggle() {
    if (!toggleTarget) return;
    setToggleLoading(true);
    try {
      const updated = await adminApi.toggleDepartmentActive(toggleTarget.id);
      toast.success(
        updated.active ? "Department activated." : "Department deactivated.",
      );
      setToggleTarget(null);
      await reload();
    } catch (toggleError) {
      toast.error(toggleError.message || "Could not update department status.");
    } finally {
      setToggleLoading(false);
    }
  }

  if (loading) return <SkeletonList rows={4} />;
  if (error) {
    return (
      <div role="alert" className="text-sm text-red-600">
        <p>{error.status === 404 ? "Department not found" : error.message}</p>
        <Button onClick={reload}>Retry</Button>
        {id && (
          <Link className="ml-3" to="/admin/departments">
            Back to Departments
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {id ? (
        <DepartmentDetails
          department={departments[0]}
          onEdit={openEdit}
          onToggle={setToggleTarget}
        />
      ) : (
        <>
          <PageHeader
            title="Department Management"
            description="Manage maintenance departments and their assignments."
            actions={
              <Button onClick={openAdd}>
                <Plus className="h-4 w-4" /> Add Department
              </Button>
            }
          />

          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/50" />
              <TextInput
                value={query}
                onChange={(event) => filter("q", event.target.value)}
                placeholder="Search departments…"
                aria-label="Search departments"
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(event) => filter("status", event.target.value)}
              aria-label="Filter by department status"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={
                departments?.length
                  ? "No departments match"
                  : "No departments yet"
              }
              message={
                departments?.length
                  ? "Try changing your search or status filter."
                  : "Create your first department to get started."
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filtered.map((department) => (
                <Card
                  key={department.id}
                  className="relative transition hover:border-teal hover:shadow-md"
                >
                  <CardBody>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal">
                          <Building2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-ink">
                              {department.name}
                            </h3>
                            <Badge
                              className={
                                department.active
                                  ? "border-green-200 bg-green-50 text-green-700"
                                  : "border-slate-200 bg-slate-100 text-slate-600"
                              }
                            >
                              {department.active ? "ACTIVE" : "INACTIVE"}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-ink-soft">
                            {department.description ||
                              "No description provided."}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        className="relative z-10"
                        size="sm"
                        onClick={() => openEdit(department)}
                        aria-label={`Edit ${department.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line/60 pt-3 text-xs text-ink-soft">
                      <div className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {department.staffCount} active staff
                      </div>
                      <div className="flex items-center gap-2">
                        <ClipboardList
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {department.complaintCount} complaints
                      </div>
                      <p>Mapped categories: {department.categoryCount}</p>
                      <p>Active categories: {department.activeCategoryCount}</p>
                      <p>Open complaints: {department.openComplaintCount}</p>
                      <p>Created: {formatDate(department.createdAt)}</p>
                      <p>Updated: {formatDate(department.updatedAt)}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <Link
                        to={
                          "/admin/departments/" +
                          encodeURIComponent(department.id)
                        }
                        state={{ listSearch: params.toString() }}
                        aria-label={"View details for " + department.name}
                        className="text-xs font-semibold text-teal after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2"
                      >
                        View details &rarr;
                      </Link>
                      <Button
                        className="relative z-10"
                        variant={department.active ? "danger" : "secondary"}
                        size="sm"
                        onClick={() => setToggleTarget(department)}
                      >
                        {department.active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
      <Modal
        open={modalOpen}
        onClose={() => !formLoading && setModalOpen(false)}
        title={editing ? "Edit Department" : "Add Department"}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Department Name" htmlFor="dept-name" required>
            <TextInput
              id="dept-name"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              maxLength={100}
              required
            />
          </FormField>
          <FormField label="Description" htmlFor="dept-desc">
            <TextArea
              id="dept-desc"
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              maxLength={500}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={formLoading}>
              {editing ? "Save" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => !toggleLoading && setToggleTarget(null)}
        onConfirm={handleToggle}
        loading={toggleLoading}
        danger={Boolean(toggleTarget?.active)}
        title={
          toggleTarget?.active
            ? "Deactivate department?"
            : "Activate department?"
        }
        confirmLabel={toggleTarget?.active ? "Deactivate" : "Activate"}
        message={
          toggleTarget?.active
            ? `${toggleTarget.name} has ${toggleTarget.staffCount || 0} staff member(s), ${toggleTarget.categoryCount || 0} mapped category(ies) (${toggleTarget.activeCategoryCount || 0} active), and ${toggleTarget.openComplaintCount || 0} open complaint(s) (${toggleTarget.complaintCount || 0} total). Its active categories will also be deactivated. Historical complaints and staff records will be retained.`
            : `Activate ${toggleTarget?.name}? This will not automatically reactivate categories previously mapped to it.`
        }
      />
    </div>
  );
}
