import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";

const LABELS = {
  student: "Dashboard",
  report: "Report Issue",
  complaints: "Complaints",
  staff: "Dashboard",
  tasks: "My Tasks",
  unassigned: "Unassigned Tasks",
  completed: "Completed Tasks",
  admin: "Dashboard",
  analytics: "Analytics",
  users: "User Management",
  departments: "Departments",
  categories: "Categories",
  locations: "Locations",
  sla: "SLA Rules",
  notifications: "Notifications",
  profile: "Profile",
  settings: "Settings",
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Auto-generated breadcrumb trail from the current path. */
export default function Breadcrumbs() {
  const { pathname, state } = useLocation();
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return null;

  let href = "";
  return (
    <nav aria-label="Breadcrumb" className="mb-4 min-w-0 max-w-full">
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1 text-xs text-ink-soft">
        <li className="flex shrink-0 items-center gap-1">
          <Home className="h-3 w-3" aria-hidden="true" />
          <span>Home</span>
        </li>
        {parts.map((part, i) => {
          href += `/${part}`;
          const isLast = i === parts.length - 1;
          const prev = parts[i - 1];
          const label =
            LABELS[part] ||
            (part.startsWith("CMP")
              ? part
              : prev === "departments"
                ? state?.departmentName || "Department Details"
                : UUID_PATTERN.test(part)
                  ? "Details"
                  : part);
          return (
            <li key={href} className="flex min-w-0 items-center gap-1">
              <ChevronRight className="h-3 w-3 shrink-0 text-line" aria-hidden="true" />
              {isLast ? (
                <span className="break-words font-medium text-ink" aria-current="page">
                  {label}
                </span>
              ) : (
                <Link to={href} className="whitespace-nowrap transition-colors hover:text-teal">
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
