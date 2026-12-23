import { ClipboardList, Menu } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { ROLES, ROLE_BASE_PATHS } from "../../constants";
import Logo from "./Logo.jsx";
import NotificationsDropdown from "./NotificationsDropdown.jsx";
import ProfileDropdown from "./ProfileDropdown.jsx";

function WorkspaceHeader({ role }) {
  const { pathname } = useLocation();
  const home = ROLE_BASE_PATHS[role];
  const isStaff = role === ROLES.STAFF;
  const studentLinks = [
    ["Dashboard", home],
    ["Report Issue", "/student/report"],
    ["My Complaints", "/student/complaints"],
  ];
  const staffTasksActive =
    pathname === "/staff/tasks" ||
    ["/staff/unassigned", "/staff/completed", "/staff/complaints/"].some(
      (path) => pathname.startsWith(path),
    );

  return (
    <header className="relative z-30 flex shrink-0 flex-wrap items-center justify-between border-b border-line bg-white px-3 sm:px-6 lg:gap-8 lg:px-8">
      <Link
        to={home}
        className="flex h-16 items-center"
        aria-label="CampusCare AI dashboard"
      >
        <Logo className="max-[370px]:[&_p:last-child]:hidden" />
      </Link>
      {!isStaff && (
        <nav
          aria-label="Main navigation"
          className="order-last flex w-full justify-evenly border-t border-line/60 sm:justify-center sm:gap-5 lg:order-none lg:h-16 lg:w-auto lg:flex-1 lg:justify-start lg:border-0"
        >
          {studentLinks.map(([label, to]) => {
            const active =
              pathname === to ||
              (to === "/student/complaints" && pathname.startsWith(to + "/"));
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={
                  "flex items-center border-b-2 px-1 py-3 text-xs font-semibold sm:px-2 sm:text-sm " +
                  (active
                    ? "border-teal text-teal"
                    : "border-transparent text-ink-soft hover:text-teal")
                }
              >
                {label}
              </Link>
            );
          })}
        </nav>
      )}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {isStaff && (
          <Link
            to="/staff/tasks"
            aria-current={staffTasksActive ? "page" : undefined}
            aria-label="My Tasks"
            className={
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:py-2 sm:text-sm " +
              (staffTasksActive
                ? "border-teal/30 bg-teal-soft text-teal"
                : "border-line bg-cream/60 text-ink-soft hover:border-teal/30 hover:bg-cream hover:text-teal")
            }
          >
            <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="max-[420px]:sr-only">My Tasks</span>
          </Link>
        )}
        <NotificationsDropdown />
        <ProfileDropdown />
      </div>
    </header>
  );
}

export default function Topbar({ role, onMenuClick }) {
  if (role === ROLES.STUDENT || role === ROLES.STAFF) {
    return <WorkspaceHeader role={role} />;
  }
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-cream/90 px-4 backdrop-blur lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-ink-soft transition-colors hover:bg-cream-dark lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="hidden text-sm text-ink-soft sm:block">
          Welcome back — let's keep campus running smoothly.
        </span>
      </div>
      <div className="flex items-center gap-2">
        <NotificationsDropdown />
        <ProfileDropdown />
      </div>
    </header>
  );
}
