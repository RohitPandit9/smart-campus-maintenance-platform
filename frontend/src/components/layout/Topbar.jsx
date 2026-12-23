import { Menu } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { ROLES, ROLE_BASE_PATHS } from "../../constants";
import Logo from "./Logo.jsx";
import NotificationsDropdown from "./NotificationsDropdown.jsx";
import ProfileDropdown from "./ProfileDropdown.jsx";

function WorkspaceHeader({ role }) {
  const { pathname } = useLocation();
  const home = ROLE_BASE_PATHS[role];
  const links =
    role === ROLES.STUDENT
      ? [
          ["Dashboard", home],
          ["Report Issue", "/student/report"],
          ["My Complaints", "/student/complaints"],
        ]
      : [["My Tasks", "/staff/tasks"]];

  return (
    <header className="relative z-30 flex shrink-0 flex-wrap items-center justify-between border-b border-line bg-white px-3 sm:px-6 lg:gap-8 lg:px-8">
      <Link
        to={home}
        className="flex h-16 items-center"
        aria-label="CampusCare AI dashboard"
      >
        <Logo className="max-[370px]:[&_p:last-child]:hidden" />
      </Link>
      <nav
        aria-label="Main navigation"
        className="order-last flex w-full justify-evenly border-t border-line/60 sm:justify-center sm:gap-5 lg:order-none lg:h-16 lg:w-auto lg:flex-1 lg:justify-start lg:border-0"
      >
        {links.map(([label, to]) => {
          const active =
            pathname === to ||
            (to === "/student/complaints" && pathname.startsWith(to + "/")) ||
            (to === "/staff/tasks" &&
              [
                "/staff/unassigned",
                "/staff/completed",
                "/staff/complaints/",
              ].some((path) => pathname.startsWith(path)));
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
      <div className="flex items-center gap-1 sm:gap-2">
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
