import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search, ClipboardList, PlusCircle, ArrowUpDown } from "lucide-react";
import useComplaintPage from "../../hooks/useComplaintPage";
import adminApi from "../../services/api/adminApi";
import useAsync from "../../hooks/useAsync";
import {
  COMPLAINT_STATUSES,
  PRIORITIES,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "../../constants";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badge.jsx";
import { TextInput, Select } from "../../components/ui/FormField.jsx";
import {
  TableWrapper,
  THead,
  TRow,
  TCell,
} from "../../components/ui/Table.jsx";
import Pagination from "../../components/ui/Pagination.jsx";
import { SkeletonList } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { formatDate, timeAgo } from "../../utils/date";

export default function MyComplaints() {
  const navigate = useNavigate();
  const { data: categoriesData, reload: reloadCategories } = useAsync(
    () => adminApi.getCategories(),
    [],
  );
  const categories = categoriesData || [];

  const [search, setSearch] = useState("");
  const [params, setParams] = useSearchParams();
  const requestedStatus = params.get("status");
  const statusFilter = [...COMPLAINT_STATUSES, "PENDING", "COMPLETED"].includes(
    requestedStatus,
  )
    ? requestedStatus
    : "";
  const [categoryFilter, setCategoryFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);

  const {
    rows: paginated,
    total,
    pageCount,
    loading,
    error,
    reload,
  } = useComplaintPage({
    mine: true,
    page,
    setPage,
    search,
    status: statusFilter,
    categoryId: categoryFilter,
    priority: priorityFilter,
    sort: sortOrder,
  });
  const empty =
    !search.trim() && !categoryFilter && !priorityFilter && !statusFilter;
  useEffect(() => {
    const refresh = () => {
      reload();
      reloadCategories();
    };
    const sync = (event) => {
      if (event.key === "campuscare_mock_db_v1") refresh();
    };
    window.addEventListener("storage", sync);
    window.addEventListener("campuscare:mock-store", refresh);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("campuscare:mock-store", refresh);
    };
  }, [reload, reloadCategories]);

  function resetPage() {
    setPage(1);
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Complaints"
          description="View and track all your campus maintenance requests."
          actions={
            <Button onClick={() => navigate("/student/report")}>
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report New Issue
            </Button>
          }
        />
        <EmptyState
          icon={ClipboardList}
          title="Could not load your complaints"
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
        title="My Complaints"
        description="View and track all your campus maintenance requests."
        actions={
          <Button onClick={() => navigate("/student/report")}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Report New Issue
          </Button>
        }
      />

      {/* Filters */}
      <Card className="mb-4">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <TextInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetPage();
              }}
              placeholder="Search by title or ID…"
              className="pl-9"
              aria-label="Search complaints"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.value) next.set("status", e.target.value);
              else next.delete("status");
              setParams(next, { replace: true });
              resetPage();
            }}
            aria-label="Filter by status"
            className="w-auto"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">
              Pending (submitted, assigned, reopened)
            </option>
            <option value="COMPLETED">Resolved + verified</option>
            {COMPLAINT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              resetPage();
            }}
            aria-label="Filter by category"
            className="w-auto"
          >
            <option value="">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              resetPage();
            }}
            aria-label="Filter by priority"
            className="w-auto"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </Select>
          <button
            type="button"
            onClick={() => {
              resetPage();
              setSortOrder((v) => (v === "newest" ? "oldest" : "newest"));
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-ink transition-colors hover:border-ink/40 hover:bg-cream cursor-pointer"
            aria-label={`Sort by ${sortOrder === "newest" ? "oldest" : "newest"} first`}
          >
            <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            {sortOrder === "newest" ? "Newest" : "Oldest"}
          </button>
        </div>
      </Card>

      {/* Table */}
      {loading ? (
        <Card>
          <div className="p-5">
            <SkeletonList rows={6} />
          </div>
        </Card>
      ) : paginated.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={empty ? "No complaints yet" : "No matching complaints"}
          message={
            empty
              ? "Report your first campus issue using the button above."
              : "Try adjusting your search or filters."
          }
          action={
            empty && (
              <Button size="sm" onClick={() => navigate("/student/report")}>
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Report Issue
              </Button>
            )
          }
        />
      ) : (
        <Card className="min-w-0 overflow-hidden">
          <TableWrapper>
            <THead
              columns={[
                { key: "id", label: "ID" },
                { key: "title", label: "Title" },
                { key: "category", label: "Category" },
                { key: "department", label: "Department" },
                { key: "location", label: "Location" },
                { key: "status", label: "Status" },
                { key: "priority", label: "Priority" },
                { key: "created", label: "Submitted" },
                { key: "updated", label: "Updated" },
              ]}
            />
            <tbody>
              {paginated.map((c) => (
                <TRow
                  key={c.id}
                  onClick={() => navigate(`/student/complaints/${c.id}`)}
                >
                  <TCell className="whitespace-nowrap tabular font-mono text-xs text-teal">
                    {c.id}
                  </TCell>
                  <TCell className="max-w-[220px] truncate font-medium text-ink">
                    {c.title}
                  </TCell>
                  <TCell>{c.category}</TCell>
                  <TCell>{c.departmentName || "—"}</TCell>
                  <TCell className="max-w-[160px] truncate text-xs text-ink-soft">
                    {c.location}
                  </TCell>
                  <TCell>
                    <StatusBadge status={c.status} />
                  </TCell>
                  <TCell>
                    <PriorityBadge priority={c.priority} />
                  </TCell>
                  <TCell className="text-xs text-ink-soft">
                    {formatDate(c.createdAt)}
                  </TCell>
                  <TCell className="text-xs text-ink-soft/60">
                    {timeAgo(c.updatedAt)}
                  </TCell>
                </TRow>
              ))}
            </tbody>
          </TableWrapper>
          <p role="status" className="px-4 py-2 text-xs text-ink-soft">
            {total} complaints &middot; Page {page} of {pageCount}
          </p>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
          />
        </Card>
      )}
    </div>
  );
}
