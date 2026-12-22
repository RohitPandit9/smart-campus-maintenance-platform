import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  ClipboardList,
  MessageSquare,
  RotateCcw,
  Star,
  Timer,
  Trash2,
  UserRound,
} from "lucide-react";
import toast from "react-hot-toast";
import { NOTIFICATION_TYPES, PAGE_SIZE } from "../../constants";
import useNotifications from "../../hooks/useNotifications";
import { timeAgo } from "../../utils/date";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody } from "../../components/ui/Card.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Pagination from "../../components/ui/Pagination.jsx";
import { Select, TextInput } from "../../components/ui/FormField.jsx";
import { SkeletonList } from "../../components/ui/Skeleton.jsx";

const TYPE_ICONS = {
  COMPLAINT: ClipboardList,
  ASSIGNMENT: UserRound,
  STATUS_UPDATE: Bell,
  COMMENT: MessageSquare,
  RESOLUTION: Check,
  REOPENED: RotateCcw,
  SLA: Timer,
  FEEDBACK: Star,
};

export default function NotificationsPage() {
  const {
    notifications,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
    deleteNotification,
    openNotification,
  } = useNotifications();
  const [view, setView] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notifications.filter((notification) => {
      if (view === "UNREAD" && notification.isRead) return false;
      if (view === "READ" && !notification.isRead) return false;
      if (type !== "ALL" && notification.type !== type) return false;
      if (
        query &&
        ![
          notification.title,
          notification.message,
          notification.relatedComplaintId,
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query))
      ) {
        return false;
      }
      return true;
    });
  }, [notifications, search, type, view]);

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.max(1, Math.min(page, pageCount || 1));
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  async function handleMarkRead(id) {
    try {
      await markRead(id);
    } catch (actionError) {
      toast.error(
        actionError.message || "Could not mark this notification as read.",
      );
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllRead();
      toast.success("All notifications marked as read.");
    } catch (actionError) {
      toast.error(
        actionError.message || "Could not mark notifications as read.",
      );
    }
  }

  async function handleDelete(id) {
    try {
      await deleteNotification(id);
      toast.success("Notification deleted.");
    } catch (actionError) {
      toast.error(actionError.message || "Could not delete this notification.");
    }
  }

  if (loading) return <SkeletonList rows={5} />;

  if (error) {
    return (
      <Card>
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-600">
            {error.message || "Failed to load notifications."}
          </p>
          <Button variant="secondary" onClick={refresh}>
            Try again
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`}
        actions={
          unreadCount > 0 && (
            <Button variant="secondary" onClick={handleMarkAllRead}>
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </Button>
          )
        }
      />

      <Card>
        <CardBody className="space-y-4">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Notification views"
          >
            {[
              ["ALL", `All (${notifications.length})`],
              ["UNREAD", `Unread (${unreadCount})`],
              ["READ", `Read (${notifications.length - unreadCount})`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                onClick={() => {
                  setView(value);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  view === value
                    ? "bg-teal text-white"
                    : "bg-cream text-ink-soft hover:bg-cream-dark hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextInput
              aria-label="Search notifications"
              placeholder="Search notifications…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Filter by notification type"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All notification types</option>
              {Object.entries(NOTIFICATION_TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </CardBody>
      </Card>

      <div className="mt-4 space-y-3">
        {notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            message="Updates about your complaints will appear here."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No matching notifications"
            message="Try changing the search or filters."
          />
        ) : (
          visible.map((notification) => {
            const Icon = TYPE_ICONS[notification.type] || Bell;
            return (
              <Card
                key={notification.id}
                className={
                  !notification.isRead ? "border-teal/30 bg-teal-soft/20" : ""
                }
              >
                <CardBody className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mist text-teal">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <button
                    type="button"
                    onClick={() => openNotification(notification)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {notification.title}
                      </span>
                      {!notification.isRead && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-teal"
                          aria-label="Unread"
                        />
                      )}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-ink-soft">
                      {notification.message}
                    </span>
                    <span className="mt-2 block text-xs text-ink-soft/70">
                      {NOTIFICATION_TYPES[notification.type] || "Notification"}
                      {notification.relatedComplaintId
                        ? ` · ${notification.relatedComplaintId}`
                        : ""}
                      {` · ${timeAgo(notification.createdAt)}`}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    {!notification.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notification.id)}
                        className="rounded-md p-2 text-ink-soft hover:bg-cream-dark hover:text-teal"
                        aria-label={`Mark ${notification.title} as read`}
                        title="Mark as read"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(notification.id)}
                      className="rounded-md p-2 text-ink-soft hover:bg-cream-dark hover:text-red-600"
                      aria-label={`Delete ${notification.title}`}
                      title="Delete notification"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardBody>
              </Card>
            );
          })
        )}
      </div>
      <div className="mt-4">
        <Pagination
          page={currentPage}
          pageCount={pageCount}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
