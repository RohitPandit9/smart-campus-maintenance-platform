import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";
import Breadcrumbs from "./Breadcrumbs.jsx";

/** Shared shell: sidebar + topbar + scrollable content area. */
export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-dvh w-full max-w-full bg-cream">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="min-w-0 flex-1 px-4 py-6 lg:px-8" id="main-content">
          <Breadcrumbs />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
