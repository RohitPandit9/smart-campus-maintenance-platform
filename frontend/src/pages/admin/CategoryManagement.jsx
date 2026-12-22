import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Layers3,
  Pencil,
  Plus,
  Search,
  CircleCheck,
  CircleMinus,
  LayoutGrid,
  List,
  EllipsisVertical,
} from "lucide-react";
import toast from "react-hot-toast";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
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

export default function CategoryManagement() {
  const {
    data: categories,
    loading: categoriesLoading,
    error: categoriesError,
    reload: reloadCategories,
  } = useAsync(() => adminApi.getCategories(), []);
  const {
    data: departments,
    loading: departmentsLoading,
    error: departmentsError,
    reload: reloadDepartments,
  } = useAsync(() => adminApi.getDepartments(), []);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [sort, setSort] = useState("asc");
  const [list, setList] = useState(false);
  const [dialog, setDialog] = useState(null);
  const selected = categories?.find((category) => category.id === dialog?.id);
  const activeCount =
    categories?.filter((category) => category.active).length ?? 0;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    departmentId: "",
  });
  const [formLoading, setFormLoading] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  useEffect(() => {
    const refresh = () => {
      reloadCategories();
      reloadDepartments();
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("campuscare:mock-store", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("campuscare:mock-store", refresh);
    };
  }, [reloadCategories, reloadDepartments]);

  const activeDepartments = (departments || []).filter(
    (department) => department.active,
  );
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (categories || [])
      .filter((category) => {
        const searchable =
          `${category.name} ${category.description || ""} ${category.departmentName || ""}`.toLowerCase();
        if (normalized && !searchable.includes(normalized)) return false;
        if (departmentFilter && category.departmentId !== departmentFilter)
          return false;
        if (statusFilter === "ACTIVE" && !category.active) return false;
        if (statusFilter === "INACTIVE" && category.active) return false;
        return true;
      })
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "en", {
            numeric: true,
            sensitivity: "base",
          }) * (sort === "asc" ? 1 : -1),
      );
  }, [categories, query, statusFilter, departmentFilter, sort]);

  function openAdd() {
    setEditing(null);
    setForm({
      name: "",
      description: "",
      departmentId:
        activeDepartments.find((d) => d.id === departmentFilter)?.id ||
        activeDepartments[0]?.id ||
        "",
    });
    setModalOpen(true);
  }

  function openEdit(category) {
    setEditing(category);
    setForm({
      name: category.name,
      description: category.description || "",
      departmentId: category.departmentId || "",
    });
    setModalOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.departmentId) {
      toast.error("Category name and department are required.");
      return;
    }
    setFormLoading(true);
    try {
      if (editing) {
        await adminApi.updateCategory(editing.id, form);
        toast.success("Category updated.");
      } else {
        await adminApi.createCategory(form);
        toast.success("Category created.");
      }
      setModalOpen(false);
      await Promise.all([reloadCategories(), reloadDepartments()]);
    } catch (saveError) {
      toast.error(saveError.message || "Could not save the category.");
    } finally {
      setFormLoading(false);
    }
  }

  async function handleToggle() {
    if (!toggleTarget) return;
    setToggleLoading(true);
    try {
      const updated = await adminApi.toggleCategoryActive(toggleTarget.id);
      toast.success(
        updated.active ? "Category activated." : "Category deactivated.",
      );
      setToggleTarget(null);
      await reloadCategories();
    } catch (toggleError) {
      toast.error(toggleError.message || "Could not update category status.");
    } finally {
      setToggleLoading(false);
    }
  }

  if (categoriesLoading || departmentsLoading) return <SkeletonList rows={5} />;
  if (categoriesError || departmentsError) {
    const loadError = categoriesError || departmentsError;
    return (
      <div role="alert" className="text-sm text-red-600">
        Could not load category management data. {loadError.message}
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full space-y-6">
      <PageHeader
        title="Complaint Categories"
        description="Manage categories and the departments responsible for them."
        actions={
          <Button onClick={openAdd} disabled={activeDepartments.length === 0}>
            <Plus className="h-4 w-4" /> Add Category
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={Layers3}
          label="Total categories"
          value={categories?.length ?? 0}
        />
        <StatCard
          icon={CircleCheck}
          label="Active"
          value={activeCount}
          tone="green"
        />
        <StatCard
          icon={CircleMinus}
          label="Inactive"
          value={(categories?.length ?? 0) - activeCount}
          tone="slate"
        />
      </div>
      {!activeDepartments.length && (
        <p className="text-sm text-ink-soft">
          Activate a department before adding a category.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 [&>select]:w-auto [&>select]:max-w-full">
        <div className="relative min-w-0 grow basis-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft/50" />
          <TextInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search categories or departments…"
            aria-label="Search categories"
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
        >
          <option value="">All departments</option>
          {departments?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
              {!d.active ? " (inactive)" : ""}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by category status"
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </Select>
        <Select
          aria-label="Sort categories"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="asc">Name A–Z</option>
          <option value="desc">Name Z–A</option>
        </Select>
        <div className="flex rounded-lg border border-line bg-white p-1">
          {[LayoutGrid, List].map((Icon, i) => (
            <Button
              key={i}
              size="sm"
              variant={list === Boolean(i) ? "primary" : "ghost"}
              aria-label={i ? "List view" : "Grid view"}
              aria-pressed={list === Boolean(i)}
              onClick={() => setList(Boolean(i))}
            >
              <Icon size={16} />
            </Button>
          ))}
        </div>
        {(query || departmentFilter || statusFilter !== "ALL") && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setQuery("");
              setStatusFilter("ALL");
              setDepartmentFilter("");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers3}
          title={
            categories?.length ? "No categories match" : "No categories yet"
          }
          message={
            categories?.length
              ? "Try changing your search or clearing the filters."
              : "Create a category and map it to an active department."
          }
        />
      ) : (
        <div
          className={
            list
              ? "space-y-3"
              : "grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3"
          }
        >
          {filtered.map((category) => (
            <Card
              key={category.id}
              className={
                "flex min-w-0 gap-4 p-4 transition hover:border-teal/40 hover:shadow-md " +
                (list ? "flex-col md:flex-row md:items-center" : "flex-col")
              }
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-3">
                  <Layers3
                    className="shrink-0 rounded-lg bg-teal-soft p-2 text-teal"
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="mb-1 line-clamp-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]">
                      {category.name}
                    </h3>
                    <Badge
                      className={
                        category.active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }
                    >
                      {category.active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={"Actions for " + category.name}
                    aria-haspopup="dialog"
                    onClick={() => setDialog({ id: category.id })}
                  >
                    <EllipsisVertical size={17} />
                  </Button>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-ink-soft [overflow-wrap:anywhere]">
                  {category.description || "No description provided."}
                </p>
              </div>
              <div
                className={
                  "flex min-w-0 gap-2 text-xs text-ink-soft " +
                  (list
                    ? "flex-col md:w-44"
                    : "flex-wrap items-center justify-between")
                }
              >
                <span
                  className="min-w-0 truncate"
                  title={category.departmentName}
                >
                  {" "}
                  {category.departmentName || "Department unavailable"}
                </span>
                <span className="flex items-center gap-1">
                  <ClipboardList size={14} />
                  {category.complaintCount ?? 0}{" "}
                  {category.complaintCount === 1 ? "complaint" : "complaints"}
                </span>
              </div>
              <div
                className={
                  "flex items-center justify-between gap-3 " +
                  (list ? "" : "border-t border-line pt-3")
                }
              >
                <button
                  type="button"
                  className="cursor-pointer text-sm font-semibold text-teal hover:underline"
                  onClick={() => setDialog({ id: category.id, details: true })}
                >
                  View details
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={"Edit " + category.name}
                  onClick={() => openEdit(category)}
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
          title={dialog.details ? "Category details" : "Category actions"}
          onClose={() => setDialog(null)}
        >
          <div className="flex flex-col gap-3 text-sm text-ink-soft [overflow-wrap:anywhere]">
            <strong className="text-ink">{selected.name}</strong>
            {dialog.details ? (
              <>
                <p className="whitespace-pre-wrap">
                  {selected.description || "No description provided."}
                </p>
                <p>Department: {selected.departmentName || "Unavailable"}</p>
                <p>Status: {selected.active ? "Active" : "Inactive"}</p>
                <p>Complaints: {selected.complaintCount ?? 0}</p>
                <p>Created: {formatDate(selected.createdAt)}</p>
                <p>Updated: {formatDate(selected.updatedAt)}</p>
              </>
            ) : (
              <Button
                variant="secondary"
                onClick={() => setDialog({ ...dialog, details: true })}
              >
                View details
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                setDialog(null);
                openEdit(selected);
              }}
            >
              Edit category
            </Button>
            {!dialog.details && (
              <Button
                variant="ghost"
                className={selected.active ? "text-red-600" : ""}
                onClick={() => {
                  setDialog(null);
                  setToggleTarget(selected);
                }}
              >
                {selected.active ? "Deactivate" : "Activate"}
              </Button>
            )}
          </div>
        </Modal>
      )}
      <Modal
        open={modalOpen}
        onClose={() => !formLoading && setModalOpen(false)}
        title={editing ? "Edit Category" : "Add Category"}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Category Name" htmlFor="category-name" required>
            <TextInput
              id="category-name"
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              maxLength={100}
              required
            />
          </FormField>
          <FormField label="Description" htmlFor="category-description">
            <TextArea
              id="category-description"
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              maxLength={500}
            />
          </FormField>
          <FormField label="Department" htmlFor="category-department" required>
            <Select
              id="category-department"
              value={form.departmentId}
              onChange={(event) =>
                setForm({ ...form, departmentId: event.target.value })
              }
              required
            >
              <option value="">Select an active department…</option>
              {editing &&
                !activeDepartments.some(
                  (department) => department.id === editing.departmentId,
                ) && (
                  <option value={editing.departmentId}>
                    {editing.departmentName || "Inactive department"} (inactive
                    mapping)
                  </option>
                )}
              {activeDepartments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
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
          toggleTarget?.active ? "Deactivate category?" : "Activate category?"
        }
        confirmLabel={toggleTarget?.active ? "Deactivate" : "Activate"}
        message={
          toggleTarget?.active
            ? `${toggleTarget.name} is linked to ${toggleTarget.complaintCount || 0} complaint(s). Deactivating it prevents new complaints from using this category; existing complaint records will be retained.`
            : `Activate ${toggleTarget?.name}? It can only be used for new complaints while its mapped department is active.`
        }
      />
    </div>
  );
}
