import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { ROLE_BASE_PATHS } from "../../constants";
import { useAuth } from "../../context/AuthContext.jsx";
import useClickOutside from "../../hooks/useClickOutside";
import Avatar from "../ui/Avatar.jsx";
import { Badge } from "../ui/Badge.jsx";
import toast from "react-hot-toast";

export default function ProfileDropdown() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const basePath = ROLE_BASE_PATHS[user?.role];
  useClickOutside(ref, () => setOpen(false));

  async function handleLogout() {
    await logout();
    toast.success("Signed out successfully.");
    navigate("/login", { replace: true });
  }

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-cream-dark cursor-pointer"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
      >
        <Avatar name={user.name} src={user.profilePhoto} size="sm" />
        <div className="hidden text-left sm:block">
          <p className="max-w-44 truncate text-sm font-medium leading-tight text-ink">
            {user.name}
          </p>
          <p className="text-[11px] capitalize leading-tight text-ink-soft/70">
            {user.role.toLowerCase()}
          </p>
        </div>
        <ChevronDown className="h-4 w-4 text-ink-soft/70" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-line bg-white py-1 shadow-lg"
          role="menu"
        >
          <div className="border-b border-line/60 px-4 py-3">
            <p className="text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-soft">{user.email}</p>
            <Badge className="mt-2 bg-teal-soft text-teal border-teal/20">
              {user.role}
            </Badge>
          </div>
          {basePath && (
            <>
              <Link
                to={`${basePath}/profile`}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-ink transition-colors hover:bg-cream"
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                Profile
              </Link>
              <Link
                to={`${basePath}/settings`}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-ink transition-colors hover:bg-cream"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                Settings
              </Link>
            </>
          )}
          <button
            type="button"
            role="menuitem"
            data-unsaved-navigation
            onClick={handleLogout}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 transition-colors hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
