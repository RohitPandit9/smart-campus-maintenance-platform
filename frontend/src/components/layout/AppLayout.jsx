import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";
import Breadcrumbs from "./Breadcrumbs.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { ROLES } from "../../constants";

/** Shared shell: sidebar + topbar + scrollable content area. */
export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const admin = user?.role === ROLES.ADMIN;

  return (
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-cream">
      {admin && (
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar role={user?.role} onMenuClick={() => setSidebarOpen(true)} />
        {/* Keep absolutely positioned labels inside the scrolling content. */}
        <main
          className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-6 lg:px-8"
          id="main-content"
        >
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
