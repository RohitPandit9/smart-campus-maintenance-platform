import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Layers3, Pencil, Plus, Search } from "lucide-react";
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
    return (categories || []).filter((category) => {
      const searchable =
        `${category.name} ${category.description || ""} ${category.departmentName || ""}`.toLowerCase();
      if (normalized && !searchable.includes(normalized)) return false;
      if (statusFilter === "ACTIVE" && !category.active) return false;
      if (statusFilter === "INACTIVE" && category.active) return false;
      return true;
    });
  }, [categories, query, statusFilter]);

  function openAdd() {
    setEditing(null);
    setForm({
      name: "",
      description: "",
      departmentId: activeDepartments[0]?.id || "",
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

      <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="relative min-w-0">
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
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by category status"
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Layers3}
          title={
            categories?.length ? "No categories match" : "No categories yet"
          }
          message={
            categories?.length
              ? "Try changing your search or status filter."
              : "Create a category and map it to an active department."
          }
        />
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          {filtered.map((category) => (
            <Card key={category.id} className="min-w-0 overflow-hidden">
              <CardBody>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-soft text-teal">
                      <Layers3 className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          {category.name}
                        </h3>
                        <Badge
                          className={
                            category.active
                              ? "border-green-200 bg-green-50 text-green-700"
                              : "border-slate-200 bg-slate-100 text-slate-600"
                          }
                        >
                          {category.active ? "ACTIVE" : "INACTIVE"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-ink-soft">
                        {category.description || "No description provided."}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(category)}
                    aria-label={`Edit ${category.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 border-t border-line/60 pt-3 text-xs text-ink-soft sm:grid-cols-2 sm:gap-3">
                  <p className="break-words">Department: {category.departmentName || "Unavailable"}</p>
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                    {category.complaintCount} complaints
                  </div>
                  <p>Created: {formatDate(category.createdAt)}</p>
                  <p>Updated: {formatDate(category.updatedAt)}</p>
                </div>

                <div className="mt-4 flex justify-end">
                  <Button
                    variant={category.active ? "danger" : "secondary"}
                    size="sm"
                    onClick={() => setToggleTarget(category)}
                  >
                    {category.active ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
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
