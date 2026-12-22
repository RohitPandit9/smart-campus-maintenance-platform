import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import DepartmentDetails from "./DepartmentDetails.jsx";
import {
  Building2,
  Layers3,
  Clock3,
  CircleCheck,
  CircleMinus,
  LayoutGrid,
  List,
  EllipsisVertical,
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
import Card from "../../components/ui/Card.jsx";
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
import StatCard from "../../components/ui/StatCard.jsx";

export default function DepartmentManagement() {
  const { id } = useParams();
  return <DepartmentScreen key={id || "list"} id={id} />;
}

function DepartmentScreen({ id }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const statusFilter = params.get("status") || "ALL";
  const list = params.get("view") === "list";
  const descending = params.get("sort") === "desc";
  const [actionId, setActionId] = useState(null);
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

  const selected = departments?.find((d) => d.id === actionId);
  const activeCount = departments?.filter((d) => d.active).length ?? 0;
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (departments || [])
      .filter((department) => {
        if (normalized && !department.name.toLowerCase().includes(normalized))
          return false;
        if (statusFilter === "ACTIVE" && !department.active) return false;
        if (statusFilter === "INACTIVE" && department.active) return false;
        return true;
      })
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "en", {
            numeric: true,
            sensitivity: "base",
          }) * (descending ? -1 : 1),
      );
  }, [departments, query, statusFilter, descending]);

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

          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              icon={Building2}
              label="Total departments"
              value={departments?.length ?? 0}
            />
            <StatCard
              icon={CircleCheck}
              label="Active"
              tone="green"
              value={activeCount}
            />
            <StatCard
              icon={CircleMinus}
              label="Inactive"
              tone="slate"
              value={(departments?.length ?? 0) - activeCount}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 [&>select]:w-auto [&>select]:max-w-full">
            <div className="relative min-w-0 grow basis-56">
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
            <Select
              aria-label="Sort departments"
              value={descending ? "desc" : ""}
              onChange={(e) => filter("sort", e.target.value)}
            >
              <option value="">Name A–Z</option>
              <option value="desc">Name Z–A</option>
            </Select>
            <div className="flex rounded-lg border border-line bg-white p-1">
              {[LayoutGrid, List].map((Icon, i) => (
                <Button
                  key={i}
                  size="sm"
                  variant={list === Boolean(i) ? "primary" : "ghost"}
                  aria-pressed={list === Boolean(i)}
                  aria-label={i ? "List view" : "Grid view"}
                  onClick={() => filter("view", i ? "list" : "")}
                >
                  <Icon size={16} />
                </Button>
              ))}
            </div>
            {(query || statusFilter !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.delete("q");
                  next.delete("status");
                  setParams(next, { replace: true });
                }}
              >
                Clear filters
              </Button>
            )}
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
            <div
              className={
                list
                  ? "space-y-3"
                  : "grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
              }
            >
              {filtered.map((d) => (
                <Card
                  key={d.id}
                  className={
                    "relative flex min-w-0 gap-4 p-4 transition hover:border-teal/40 hover:shadow-md " +
                    (list ? "flex-col xl:flex-row xl:items-center" : "flex-col")
                  }
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-3">
                      <Building2
                        size={36}
                        className="shrink-0 rounded-lg bg-teal-soft p-2 text-teal"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="mb-1 line-clamp-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]">
                          {d.name}
                        </h3>
                        <Badge
                          className={
                            d.active
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-600"
                          }
                        >
                          {d.active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <Button
                        className="relative z-10"
                        variant="ghost"
                        size="sm"
                        aria-label={"Actions for " + d.name}
                        aria-haspopup="dialog"
                        onClick={() => setActionId(d.id)}
                      >
                        <EllipsisVertical size={17} />
                      </Button>
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm text-ink-soft [overflow-wrap:anywhere]">
                      {d.description || "No description provided."}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-ink-soft">
                    <div className="flex items-center gap-1.5">
                      <Users size={14} className="shrink-0 text-teal" />
                      {d.staffCount} active staff
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Layers3 size={14} className="shrink-0 text-teal" />
                      {d.categoryCount}{" "}
                      {d.categoryCount === 1 ? "category" : "categories"}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ClipboardList size={14} className="shrink-0 text-teal" />
                      {d.complaintCount}{" "}
                      {d.complaintCount === 1 ? "complaint" : "complaints"}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock3
                        size={14}
                        className={
                          d.openComplaintCount
                            ? "shrink-0 text-amber-600"
                            : "shrink-0"
                        }
                      />
                      {d.openComplaintCount} open
                    </div>
                  </div>
                  <div
                    className={
                      "flex items-center justify-between gap-3 border-t border-line pt-3 " +
                      (list ? "xl:border-0 xl:pt-0" : "")
                    }
                  >
                    <Link
                      to={"/admin/departments/" + encodeURIComponent(d.id)}
                      state={{
                        listSearch: params.toString(),
                        departmentName: d.name,
                      }}
                      aria-label={"View details for " + d.name}
                      className="text-sm font-semibold text-teal after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:after:ring-2"
                    >
                        View details →
                    </Link>
                    <Button
                      variant="ghost"
                      className="relative z-10"
                      size="sm"
                      aria-label={"Edit " + d.name}
                      onClick={() => openEdit(d)}
                    >
                      <Pencil size={14} />
                      Edit
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
          {selected && (
            <Modal
              open
              size="sm"
              onClose={() => setActionId(null)}
              title="Department actions"
            >
              <div className="flex flex-col gap-3 text-sm text-ink">
                <strong className="[overflow-wrap:anywhere]">
                  {selected.name}
                </strong>
                <Link
                  className="rounded-lg border border-line p-2 text-center font-medium text-teal hover:bg-cream"
                  to={"/admin/departments/" + encodeURIComponent(selected.id)}
                  state={{
                    listSearch: params.toString(),
                    departmentName: selected.name,
                  }}
                >
                  View details
                </Link>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setActionId(null);
                    openEdit(selected);
                  }}
                >
                  Edit department
                </Button>
                <Button
                  variant="ghost"
                  className={selected.active ? "text-red-600" : ""}
                  onClick={() => {
                    setActionId(null);
                    setToggleTarget(selected);
                  }}
                >
                  {selected.active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </Modal>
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
