import { useEffect, useState } from "react";
import { Bell, MessageSquareText, ShieldAlert, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { DEFAULT_NOTIFICATION_PREFERENCES, ROLES } from "../../constants";
import { useAuth } from "../../context/AuthContext.jsx";
import useAsync from "../../hooks/useAsync";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import authApi from "../../services/api/authApi";
import Button from "../../components/ui/Button.jsx";
import Card, { CardBody, CardHeader } from "../../components/ui/Card.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";

const PREFERENCES = [
  {
    key: "complaintUpdates",
    title: "Complaint updates",
    description:
      "Status, resolution, reopen, and feedback updates on complaints.",
    icon: Bell,
  },
  {
    key: "assignments",
    title: "Assignments",
    description: "New assignments, claims, and reassignments.",
    icon: UserRound,
  },
  {
    key: "comments",
    title: "Comments",
    description: "New comments and discussion updates.",
    icon: MessageSquareText,
  },
  {
    key: "slaAlerts",
    title: "SLA alerts",
    description: "Complaint deadline and overdue alerts.",
    icon: ShieldAlert,
  },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const {
    data: savedPreferences,
    loading,
    error,
    reload,
    setData,
  } = useAsync(() => authApi.getNotificationPreferences(), [user?.id]);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    if (savedPreferences) setDraft({ ...savedPreferences });
  }, [savedPreferences]);

  const dirty = Boolean(
    savedPreferences &&
    draft &&
    Object.keys(DEFAULT_NOTIFICATION_PREFERENCES).some(
      (key) => draft[key] !== savedPreferences[key],
    ),
  );
  useUnsavedChanges(dirty && !saving);

  function toggle(key) {
    setDraft((current) => ({ ...current, [key]: !current[key] }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await authApi.updateNotificationPreferences(draft);
      setData(updated);
      setDraft({ ...updated });
      toast.success("Settings saved.");
    } catch (saveError) {
      toast.error(saveError.message || "Could not save your settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setSaving(true);
    try {
      const defaults = await authApi.updateNotificationPreferences({
        ...DEFAULT_NOTIFICATION_PREFERENCES,
      });
      setData(defaults);
      setDraft({ ...defaults });
      setResetOpen(false);
      toast.success("Notification preferences reset to default.");
    } catch (resetError) {
      toast.error(resetError.message || "Could not reset your settings.");
    } finally {
      setSaving(false);
    }
  }

  const visiblePreferences = PREFERENCES.filter(
    (preference) =>
      preference.key !== "slaAlerts" || user?.role === ROLES.ADMIN,
  );

  if (loading) {
    return (
      <>
        <PageHeader
          title="Settings"
          description="Manage your account notification preferences."
        />
        <Card>
          <CardBody>
            <p className="text-sm text-ink-soft" role="status">
              Loading settings…
            </p>
          </CardBody>
        </Card>
      </>
    );
  }

  if (error) {
    return (
      <>
        <PageHeader
          title="Settings"
          description="Manage your account notification preferences."
        />
        <EmptyState
          icon={Bell}
          title="Settings could not be loaded"
          message={error.message || "Please try again."}
          action={
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          }
        />
      </>
    );
  }

  if (!savedPreferences || !draft) {
    return (
      <>
        <PageHeader
          title="Settings"
          description="Manage your account notification preferences."
        />
        <EmptyState
          icon={Bell}
          title="Settings unavailable"
          message="No preference data was found."
        />
      </>
    );
  }

  return (
    <div className="min-w-0 max-w-full">
      <PageHeader
        title="Settings"
        description="Choose which in-app complaint notifications you want to receive."
      />
      <Card className="min-w-0 overflow-hidden">
        <CardHeader
          title="Notification preferences"
          subtitle="These choices apply to future notifications in this demo account."
          className="px-4 py-3.5 sm:px-5 sm:py-4"
        />
        <CardBody className="px-4 py-3.5 sm:px-5 sm:py-4">
          <form onSubmit={handleSave}>
            <div className="divide-y divide-line/60">
              {visiblePreferences.map(
                ({ key, title, description, icon: Icon }) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-start justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4"
                  >
                    <span className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist text-teal sm:h-9 sm:w-9">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 break-words">
                        <span className="block text-sm font-medium text-ink">
                          {title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                          {description}
                        </span>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={title}
                      checked={Boolean(draft[key])}
                      onChange={() => toggle(key)}
                      className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-teal"
                    />
                  </label>
                ),
              )}
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line/60 pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setResetOpen(true)}
                disabled={saving}
              >
                Reset to default
              </Button>
              <Button type="submit" loading={saving} disabled={!dirty}>
                Save settings
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleReset}
        title="Reset notification preferences?"
        message="All notification preferences will be turned on for this account."
        confirmLabel="Reset preferences"
        loading={saving}
      />
    </div>
  );
}
