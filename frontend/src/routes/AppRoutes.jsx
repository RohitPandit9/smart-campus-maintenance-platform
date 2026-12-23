import { Navigate, Route, Routes } from "react-router-dom";
import { ROLES } from "../constants";
import { useAuth } from "../context/AuthContext.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import AppLayout from "../components/layout/AppLayout.jsx";
import FullPageSpinner from "../components/ui/FullPageSpinner.jsx";
import NotFound from "../pages/NotFound.jsx";
import Landing from "../pages/Landing.jsx";
import NotificationsPage from "../pages/notifications/NotificationsPage.jsx";
import ProfilePage from "../pages/profile/ProfilePage.jsx";
import SettingsPage from "../pages/profile/SettingsPage.jsx";

// Auth
import Login from "../pages/auth/Login.jsx";
import Register from "../pages/auth/Register.jsx";

// Student
import StudentDashboard from "../pages/student/StudentDashboard.jsx";
import ReportIssue from "../pages/student/ReportIssue.jsx";
import MyComplaints from "../pages/student/MyComplaints.jsx";

// Shared
import ComplaintDetail from "../pages/complaints/ComplaintDetail.jsx";

// Staff
import StaffDashboard from "../pages/staff/StaffDashboard.jsx";

// Admin
import { lazy, Suspense } from "react";
import RouteSpinner from "../components/ui/FullPageSpinner.jsx";
const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard.jsx"));
const Analytics = lazy(() => import("../pages/admin/Analytics.jsx"));
import UserManagement from "../pages/admin/UserManagement.jsx";
import DepartmentManagement from "../pages/admin/DepartmentManagement.jsx";
import CategoryManagement from "../pages/admin/CategoryManagement.jsx";
import LocationManagement from "../pages/admin/LocationManagement.jsx";
import ComplaintManagement from "../pages/admin/ComplaintManagement.jsx";
import SlaManagement from "../pages/admin/SlaManagement.jsx";

/** Redirect "/app" to the right dashboard based on the logged-in role. */
function RoleHome() {
  const { user, initializing } = useAuth();
  if (initializing) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  const path = {
    [ROLES.STUDENT]: "/student",
    [ROLES.STAFF]: "/staff",
    [ROLES.ADMIN]: "/admin",
  }[user.role];
  return <Navigate to={path || "/login"} replace />;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<RouteSpinner />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<RoleHome />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Student area */}
        <Route element={<ProtectedRoute roles={[ROLES.STUDENT]} />}>
          <Route element={<AppLayout />}>
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/report" element={<ReportIssue />} />
            <Route path="/student/complaints" element={<MyComplaints />} />
            <Route
              path="/student/complaints/:id"
              element={<ComplaintDetail />}
            />
            <Route
              path="/student/notifications"
              element={<NotificationsPage />}
            />
            <Route path="/student/profile" element={<ProfilePage />} />
            <Route path="/student/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Staff area */}
        <Route element={<ProtectedRoute roles={[ROLES.STAFF]} />}>
          <Route element={<AppLayout />}>
            <Route path="/staff" element={<StaffDashboard />} />
            <Route
              path="/staff/tasks"
              element={<StaffDashboard view="all" />}
            />
            <Route
              path="/staff/unassigned"
              element={<StaffDashboard view="unassigned" />}
            />
            <Route
              path="/staff/completed"
              element={<StaffDashboard view="resolved" />}
            />
            <Route path="/staff/complaints/:id" element={<ComplaintDetail />} />
            <Route
              path="/staff/notifications"
              element={<NotificationsPage />}
            />
            <Route path="/staff/profile" element={<ProfilePage />} />
            <Route path="/staff/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        {/* Admin area */}
        <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
          <Route element={<AppLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/analytics" element={<Analytics />} />
            <Route path="/admin/users" element={<UserManagement />} />
            <Route
              path="/admin/departments/:id"
              element={<DepartmentManagement />}
            />
            <Route
              path="/admin/departments"
              element={<DepartmentManagement />}
            />
            <Route path="/admin/categories" element={<CategoryManagement />} />
            <Route path="/admin/locations" element={<LocationManagement />} />
            <Route path="/admin/complaints" element={<ComplaintManagement />} />
            <Route path="/admin/complaints/:id" element={<ComplaintDetail />} />
            <Route path="/admin/sla" element={<SlaManagement />} />
            <Route
              path="/admin/notifications"
              element={<NotificationsPage />}
            />
            <Route path="/admin/profile" element={<ProfilePage />} />
            <Route path="/admin/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
