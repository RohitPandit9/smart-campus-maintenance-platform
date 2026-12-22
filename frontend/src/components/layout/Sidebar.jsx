import { NavLink, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  BarChart3,
  Users,
  Building2,
  Layers3,
  MapPin,
  Wrench,
  Timer,
  X,
  Bell,
  UserRound,
  Settings,
} from "lucide-react";
import { ROLES } from "../../constants";
import { USE_MOCK_API } from "../../config";
import { useAuth } from "../../context/AuthContext.jsx";
import Logo from "./Logo.jsx";
import cn from "../../utils/cn";

const NAV_BY_ROLE = {
  [ROLES.STUDENT]: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/report", label: "Report Issue", icon: PlusCircle },
    { to: "/student/complaints", label: "My Complaints", icon: ClipboardList },
    { to: "/student/notifications", label: "Notifications", icon: Bell },
    { to: "/student/profile", label: "Profile", icon: UserRound },
    { to: "/student/settings", label: "Settings", icon: Settings },
  ],
  [ROLES.STAFF]: [
    { to: "/staff", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/staff/notifications", label: "Notifications", icon: Bell },
    { to: "/staff/profile", label: "Profile", icon: UserRound },
    { to: "/staff/settings", label: "Settings", icon: Settings },
  ],
  [ROLES.ADMIN]: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/admin/complaints", label: "Complaints", icon: ClipboardList },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/departments", label: "Departments", icon: Building2 },
    { to: "/admin/categories", label: "Categories", icon: Layers3 },
    { to: "/admin/locations", label: "Locations", icon: MapPin },
    { to: "/admin/sla", label: "SLA Rules", icon: Timer },
    { to: "/admin/notifications", label: "Notifications", icon: Bell },
    { to: "/admin/profile", label: "Profile", icon: UserRound },
    { to: "/admin/settings", label: "Settings", icon: Settings },
  ],
};

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const location = useLocation();
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia("(min-width: 1024px)").matches,
  );
  const nav = NAV_BY_ROLE[user?.role] || [];
  const hiddenOnMobile = !isDesktop && !open;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const updateDesktopState = () => setIsDesktop(mediaQuery.matches);
    updateDesktopState();
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", updateDesktopState);
      return () => mediaQuery.removeEventListener("change", updateDesktopState);
    }
    mediaQuery.addListener(updateDesktopState);
    return () => mediaQuery.removeListener(updateDesktopState);
  }, []);

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo light />
        <button
          type="button"
          onClick={onClose}
          tabIndex={hiddenOnMobile ? -1 : undefined}
          className="rounded-md p-1.5 text-slate-300/70 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 pb-6 scrollbar-thin"
        aria-label="Main navigation"
      >
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            tabIndex={hiddenOnMobile ? -1 : undefined}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-teal text-white shadow-sm"
                  : "text-slate-300/80 hover:bg-white/5 hover:text-white",
              )
            }
          >
            <item.icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      {USE_MOCK_API && (
        <div className="border-t border-white/10 px-5 py-4">
          <p className="text-[11px] leading-relaxed text-slate-400/70">
            Demo build — data resets when localStorage is cleared.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-ink-deep/50 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 transform border-r border-white/10 bg-ink-deep transition-transform duration-200 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Sidebar"
        aria-hidden={hiddenOnMobile}
      >
        {content}
      </aside>
    </>
  );
}
