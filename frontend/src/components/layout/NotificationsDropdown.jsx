import { useRef, useState } from "react";
import { Bell, Check, CheckCheck, Inbox } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import useNotifications from "../../hooks/useNotifications";
import { NOTIFICATION_TYPES } from "../../constants";
import { timeAgo } from "../../utils/date";
import useClickOutside from "../../hooks/useClickOutside";
import cn from "../../utils/cn";

export default function NotificationsDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));

  const {
    notifications,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
    openNotification,
    notificationsPath,
  } = useNotifications();
  const latest = notifications.slice(0, 5);
  const unread = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  async function handleMarkRead(id) {
    try {
      await markRead(id);
    } catch (actionError) {
      toast.error(
        actionError.message || "Could not mark this notification as read.",
      );
    }
  }

  async function handleMarkAll() {
    try {
      await markAllRead();
      toast.success("All notifications marked as read.");
    } catch (actionError) {
      toast.error(
        actionError.message || "Could not mark notifications as read.",
      );
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-lg p-2 text-ink-soft transition-colors hover:bg-cream-dark hover:text-ink cursor-pointer"
        aria-label={`Notifications (${unread} unread)`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 w-auto rounded-xl border border-line bg-white shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 sm:max-w-[calc(100vw-2rem)]">
          <div className="flex items-center justify-between border-b border-line/60 px-4 py-3">
            <h3 className="text-sm font-semibold text-ink">Notifications</h3>
            <div className="flex items-center gap-3">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="flex items-center gap-1 text-xs font-medium text-teal transition-colors hover:text-ink cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              )}
              <Link
                to={notificationsPath}
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-teal transition-colors hover:text-ink"
              >
                View all
              </Link>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto scrollbar-thin">
            {loading ? (
              <p className="px-4 py-8 text-center text-sm text-ink-soft">
                Loading notifications…
              </p>
            ) : error ? (
              <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
                <p className="text-sm text-red-600">
                  {error.message || "Could not load notifications."}
                </p>
                <button
                  type="button"
                  onClick={refresh}
                  className="text-xs font-medium text-teal hover:text-ink"
                >
                  Try again
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                <Inbox className="h-6 w-6 text-line" aria-hidden="true" />
                <p className="text-sm text-ink-soft">
                  You&apos;re all caught up.
                </p>
              </div>
            ) : (
              latest.map((notification) => (
                <div
                  key={notification.id}
                  className={cn(
                    "flex items-start gap-2 border-b border-line/40 px-4 py-3 last:border-b-0",
                    !notification.isRead && "bg-teal-soft/40",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => openNotification(notification)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-ink">
                        {notification.title}
                      </span>
                      {!notification.isRead && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-teal"
                          aria-label="Unread"
                        />
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                      {notification.message}
                    </span>
                    <span className="mt-1 block text-[10px] uppercase tracking-wide text-ink-soft/60">
                      {NOTIFICATION_TYPES[notification.type] || "Notification"}
                      {` · ${timeAgo(notification.createdAt)}`}
                    </span>
                  </button>
                  {!notification.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(notification.id)}
                      className="rounded-md p-1.5 text-ink-soft hover:bg-cream-dark hover:text-teal"
                      aria-label={`Mark ${notification.title} as read`}
                      title="Mark as read"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
