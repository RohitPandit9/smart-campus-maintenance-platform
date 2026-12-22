import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ROLES } from "../constants";
import { useAuth } from "../context/AuthContext.jsx";
import adminApi from "../services/api/adminApi";
import complaintApi from "../services/api/complaintApi";

const NOTIFICATION_PATHS = {
  [ROLES.STUDENT]: "/student/notifications",
  [ROLES.STAFF]: "/staff/notifications",
  [ROLES.ADMIN]: "/admin/notifications",
};

const COMPLAINT_PATHS = {
  [ROLES.STUDENT]: "/student/complaints",
  [ROLES.STAFF]: "/staff/complaints",
  [ROLES.ADMIN]: "/admin/complaints",
};

const SLA_REFRESH_INTERVAL_MS = 60 * 1000;

export default function useNotifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const current = await adminApi.getNotifications();
      setNotifications(current);
      return current;
    } catch (loadError) {
      setError(loadError);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const handleStoreChange = (event) => {
      if (!event.key || event.key === "campuscare_mock_db_v1") refresh();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const intervalId = window.setInterval(refresh, SLA_REFRESH_INTERVAL_MS);
    window.addEventListener("storage", handleStoreChange);
    window.addEventListener("campuscare:mock-store", handleStoreChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("storage", handleStoreChange);
      window.removeEventListener("campuscare:mock-store", handleStoreChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refresh, user?.id]);

  const markRead = useCallback(async (id) => {
    const updated = await adminApi.markNotificationRead(id);
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? updated : notification,
      ),
    );
    return updated;
  }, []);

  const markAllRead = useCallback(async () => {
    await adminApi.markAllNotificationsRead();
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, isRead: true })),
    );
  }, []);

  const deleteNotification = useCallback(async (id) => {
    await adminApi.deleteNotification(id);
    setNotifications((current) =>
      current.filter((notification) => notification.id !== id),
    );
  }, []);

  const openNotification = useCallback(
    async (notification) => {
      try {
        await markRead(notification.id);
        const complaintId = notification.relatedComplaintId;
        if (!complaintId) {
          toast("This notification is not linked to a complaint.");
          return;
        }
        try {
          await complaintApi.getComplaintById(complaintId);
        } catch (complaintError) {
          const notFound =
            complaintError.status === 404 ||
            complaintError.response?.status === 404 ||
            new RegExp(`^Complaint ${complaintId} not found\\.$`, "i").test(
              complaintError.message || "",
            );
          toast.error(
            notFound
              ? "The linked complaint no longer exists and cannot be opened."
              : complaintError.message ||
                  "Could not load the linked complaint.",
          );
          return;
        }
        const basePath = COMPLAINT_PATHS[user?.role];
        if (!basePath) {
          toast.error("Your account role cannot open complaint details.");
          return;
        }
        navigate(`${basePath}/${encodeURIComponent(complaintId)}`);
      } catch (openError) {
        toast.error(openError.message || "Could not open this notification.");
      }
    },
    [markRead, navigate, user?.role],
  );

  return {
    notifications,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
    deleteNotification,
    openNotification,
    notificationsPath: NOTIFICATION_PATHS[user?.role] || "/app",
  };
}
