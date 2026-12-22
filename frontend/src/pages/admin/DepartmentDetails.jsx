import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, Pencil } from "lucide-react";
import adminApi from "../../services/api/adminApi";
import complaintApi from "../../services/api/complaintApi";
import useAsync from "../../hooks/useAsync";
import {
  COMPLAINT_STATUSES,
  PRIORITIES,
  STATUS_LABELS,
  PRIORITY_LABELS,
  PAGE_SIZE,
} from "../../constants";
import { formatDate } from "../../utils/date";
import Avatar from "../../components/ui/Avatar";
import { Badge, StatusBadge, PriorityBadge } from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card, { CardBody } from "../../components/ui/Card";
import { Select, TextInput } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import { SkeletonList } from "../../components/ui/Skeleton";

const tabs = {
  overview: "Overview",
  staff: "Staff Members",
  categories: "Mapped Categories",
  complaints: "Complaints",
};

function Activity({ active }) {
  return (
    <Badge
      className={
        active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"
      }
    >
      {active ? "ACTIVE" : "INACTIVE"}
    </Badge>
  );
}

function Results({ request, children }) {
  if (request.loading) return <SkeletonList rows={3} />;
  if (request.error)
    return (
      <div
        role="alert"
        className="flex items-center gap-3 text-sm text-red-700"
      >
        {request.error.message}
        <Button variant="secondary" onClick={request.reload}>
          Retry
        </Button>
      </div>
    );
  return children(request.data);
}

export default function DepartmentDetails({ department: d, onEdit, onToggle }) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const tab = Object.hasOwn(tabs, params.get("tab"))
    ? params.get("tab")
    : "overview";
  function selectTab(value) {
    if (value !== tab) setParams({ tab: value }, { replace: true, state });
  }
  function update(changes) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true, state });
  }
  const stats = [
    ["Active staff", d.staffCount, "staff"],
    ["Mapped categories", d.categoryCount, "categories"],
    ["Total complaints", d.complaintCount, "complaints"],
    ["Open complaints", d.openComplaintCount, "complaints"],
  ];
  return (
    <>
      <Link
        className="inline-flex items-center gap-2 text-sm font-medium text-teal"
        to={{ pathname: "/admin/departments", search: state?.listSearch }}
      >
        <ArrowLeft size={16} /> Back to Departments
      </Link>
      <PageHeader
        title={d.name}
        description={d.description || "No description provided."}
        actions={
          <>
            <Activity active={d.active} />
            <Button variant="secondary" size="sm" onClick={() => onEdit(d)}>
              <Pencil size={14} /> Edit
            </Button>
            <Button
              variant={d.active ? "danger" : "secondary"}
              size="sm"
              onClick={() => onToggle(d)}
            >
              {d.active ? "Deactivate" : "Activate"}
            </Button>
          </>
        }
      />
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, count, target]) => (
          <button
            key={label}
            type="button"
            onClick={() => selectTab(target)}
            className="min-w-0 rounded-xl border border-line bg-white p-4 text-left shadow-sm hover:border-teal"
          >
            <span className="text-xs text-ink-soft">{label}</span>
            <strong className="mt-1 block text-2xl text-ink">{count}</strong>
          </button>
        ))}
      </div>
      <Card className="min-w-0 overflow-hidden">
        <nav
          aria-label="Department sections"
          className="flex flex-wrap gap-x-5 border-b border-line px-4 sm:px-5"
        >
          {Object.entries(tabs).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={tab === key ? "page" : undefined}
              onClick={() => selectTab(key)}
              className={
                "border-b-2 py-3 text-sm font-medium " +
                (tab === key
                  ? "border-teal text-teal"
                  : "border-transparent text-ink-soft hover:text-teal")
              }
            >
              {label}
            </button>
          ))}
        </nav>
        <CardBody>
          {tab === "overview" ? (
            <dl className="grid gap-5 text-sm sm:grid-cols-2">
              {[
                ["Department", d.name],
                ["Active categories", d.activeCategoryCount],
                ["Created", formatDate(d.createdAt)],
                ["Last updated", formatDate(d.updatedAt)],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-soft">{label}</dt>
                  <dd className="mt-1 font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          ) : tab === "complaints" ? (
            <Complaints id={d.id} params={params} update={update} />
          ) : (
            <Directory
              key={tab}
              staff={tab === "staff"}
              department={d}
              params={params}
              update={update}
            />
          )}
        </CardBody>
      </Card>
    </>
  );
}

function Directory({ staff, department, params, update }) {
  const [selected, setSelected] = useState(null);
  const request = useAsync(async () => {
    const rows = await (staff ? adminApi.getStaff() : adminApi.getCategories());
    return rows.filter((row) => row.departmentId === department.id);
  }, [staff, department.id]);
  const query = params.get("search") || "";
  const status = params.get("status") || "";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <TextInput
          aria-label="Search by name"
          placeholder={staff ? "Search staff" : "Search categories"}
          value={query}
          onChange={(e) => update({ search: e.target.value })}
        />
        <Select
          aria-label="Filter by activity"
          value={status}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>
      <Results request={request}>
        {(rows) => {
          if (!rows.length)
            return (
              <p>
                {staff
                  ? "No staff assigned to this department."
                  : "No categories mapped to this department."}
              </p>
            );
          const filtered = rows.filter(
            (row) =>
              (!status || row.active === (status === "active")) &&
              row.name.toLowerCase().includes(query.trim().toLowerCase()),
          );
          if (!filtered.length) return <p>No matching results.</p>;
          return (
            <ul className="divide-y divide-line">
              {filtered.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center gap-3 py-3 text-sm"
                >
                  {staff && (
                    <Avatar name={row.name} src={row.profilePhoto} size="sm" />
                  )}
                  <div className="min-w-0 flex-1 break-words">
                    <p className="font-medium">{row.name}</p>
                    <p className="text-xs text-ink-soft">
                      {staff ? row.designation : row.description}
                    </p>
                  </div>
                  <Activity active={row.active} />
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={"View " + row.name}
                    onClick={() => setSelected(row)}
                  >
                    View
                  </Button>
                </li>
              ))}
            </ul>
          );
        }}
      </Results>
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={staff ? "Staff Details" : "Category Details"}
      >
        {selected && (
          <div className="space-y-3 break-words text-sm">
            <h3 className="font-semibold">{selected.name}</h3>
            <Activity active={selected.active} />
            <p>Department: {department.name}</p>
            {staff ? (
              <>
                <p>Designation: {selected.designation || "Not provided"}</p>
                <p>Email: {selected.email || "Not provided"}</p>
              </>
            ) : (
              <p>{selected.description || "No description provided."}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function Complaints({ id, params, update }) {
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  const priority = params.get("priority") || "";
  const index = Number(params.get("page"));
  const page = Number.isSafeInteger(index) && index > 0 ? index : 0;
  const staff = useAsync(() => adminApi.getStaff(), []);
  const names = new Map(
    (staff.data || []).map((person) => [person.id, person.name]),
  );
  const request = useAsync(async () => {
    if (complaintApi.getComplaintPage) {
      return complaintApi.getComplaintPage({
        departmentId: id,
        page,
        size: PAGE_SIZE,
        search: search.trim() || undefined,
        status: status || undefined,
        priority: priority || undefined,
      });
    }
    // The development mock store exposes only the unpaged list.
    const rows = (await complaintApi.getAllComplaints()).filter(
      (row) =>
        row.departmentId === id &&
        (!status || row.status === status) &&
        (!priority || row.priority === priority) &&
        (row.id + " " + row.title)
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    );
    return {
      content: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
      totalPages: Math.ceil(rows.length / PAGE_SIZE),
    };
  }, [id, page, search, status, priority]);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-[1fr_12rem_10rem]">
        <TextInput
          aria-label="Search complaints"
          placeholder="Search complaints"
          value={search}
          onChange={(e) => update({ search: e.target.value })}
        />
        <Select
          aria-label="Complaint status"
          value={status}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {COMPLAINT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Complaint priority"
          value={priority}
          onChange={(e) => update({ priority: e.target.value })}
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>
      </div>
      {staff.error && (
        <Button variant="secondary" onClick={staff.reload}>
          Retry staff names
        </Button>
      )}
      <Results request={request}>
        {(data) => (
          <>
            {!data.content.length && (
              <p>
                No complaints found.{" "}
                {page > 0 && (
                  <Button onClick={() => update({ page: 0 })}>
                    First page
                  </Button>
                )}
              </p>
            )}
            <ul className="divide-y divide-line">
              {data.content.map((row) => (
                <li key={row.id}>
                  <Link
                    to={"/admin/complaints/" + encodeURIComponent(row.id)}
                    className="flex flex-wrap items-center gap-3 py-4 text-sm hover:text-teal"
                  >
                    <div className="min-w-0 grow basis-56 break-words">
                      <p className="text-xs text-teal">{row.id}</p>
                      <p className="font-medium">{row.title}</p>
                      <p className="text-xs text-ink-soft">
                        {[
                          row.buildingName,
                          row.location,
                          formatDate(row.createdAt),
                          row.assignedTo
                            ? names.get(row.assignedTo) || "Assigned"
                            : "Unassigned",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <PriorityBadge priority={row.priority} />
                    <StatusBadge status={row.status} />
                    <span className="text-xs font-semibold text-teal">
                      View &rarr;
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination
              page={page + 1}
              pageCount={data.totalPages}
              onPageChange={(value) => update({ page: value - 1 })}
            />
          </>
        )}
      </Results>
    </div>
  );
}
