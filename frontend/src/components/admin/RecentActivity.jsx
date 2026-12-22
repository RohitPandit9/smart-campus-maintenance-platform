import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import dashboardApi from "../../services/api/dashboardApi";
import complaintApi from "../../services/api/complaintApi";
import { formatDateTime, timeAgo } from "../../utils/date";
import { STATUS_LABELS, STATUS_DOT_COLORS } from "../../constants";
import Card, { CardHeader, CardBody } from "../ui/Card";
import { StatusBadge } from "../ui/Badge";
import Button from "../ui/Button";

const LIMIT = 5;
const newestFirst = (a, b) => Date.parse(b.at) - Date.parse(a.at);

function groupUpdates(report, extra) {
  const groups = new Map();
  // The activity feed is capped. Use complete histories whenever available.
  for (const event of report.activity || []) {
    if (!groups.has(event.complaintId))
      groups.set(event.complaintId, {
        id: event.complaintId,
        title: event.title,
        events: [],
      });
    groups.get(event.complaintId).events.push(event);
  }
  for (const c of [
    ...(report.recent || []),
    ...(report.complaints || []),
    ...extra,
  ]) {
    if (!c.statusHistory?.length) continue;
    groups.set(c.id, {
      id: c.id,
      title: c.title,
      status: c.status,
      events: [...c.statusHistory].reverse(),
      complete: true,
    });
  }
  return Array.from(groups.values())
    .map((g) => {
      g.events.sort(newestFirst);
      return {
        ...g,
        at: g.events[0].at,
        status: g.status || g.events[0].status,
      };
    })
    .sort(newestFirst);
}

function ActivityItem({ group, basePath }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(null);
  const [failed, setFailed] = useState(false);
  const events = group.complete ? group.events : history;
  useEffect(() => {
    if (!open || events) return;
    let cancelled = false;
    complaintApi
      .getComplaintById(group.id)
      .then((c) => {
        if (!cancelled)
          setHistory([...c.statusHistory].reverse().sort(newestFirst));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, events, group.id]);
  const path = basePath + "/" + encodeURIComponent(group.id);
  return (
    <li className="px-5 py-4">
      <Link className="block hover:underline" to={path}>
        <p className="line-clamp-2 text-sm font-semibold text-ink [overflow-wrap:anywhere]">
          {group.title || group.id}
        </p>
      </Link>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <Link to={path} className="font-mono text-xs text-teal hover:underline">
          {group.id}
        </Link>
        <StatusBadge status={group.status} />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-xs">
        <time
          className="text-ink-soft"
          dateTime={group.at}
          title={formatDateTime(group.at)}
        >
          {timeAgo(group.at)}
        </time>
        <button
          type="button"
          aria-expanded={open}
          aria-label={"History for " + group.id}
          className="flex cursor-pointer items-center gap-1 py-1 font-medium text-teal hover:underline"
          onClick={() => {
            setFailed(false);
            setOpen(!open);
          }}
        >
          History{events ? " (" + events.length + ")" : ""}
          <ChevronDown size={14} className={open ? "rotate-180" : ""} />
        </button>
      </div>
      {open &&
        (failed ? (
          <Link to={path} className="text-xs text-teal underline">
            Open full history in complaint details
          </Link>
        ) : !events ? (
          <p role="status">Loading history…</p>
        ) : (
          <ol className="mt-3 space-y-3 border-l border-line pl-4 text-xs">
            {events.map((entry, index) => (
              <li key={index} className="relative">
                <span
                  className={
                    "absolute -left-[21px] top-1 size-2 rounded-full ring-2 ring-white " +
                    (STATUS_DOT_COLORS[entry.status] || "bg-slate-400")
                  }
                />
                <div className="flex flex-wrap justify-between gap-1">
                  <strong className="font-medium text-ink">
                    {STATUS_LABELS[entry.status] || entry.status}
                  </strong>
                  <time className="text-ink-soft" dateTime={entry.at}>
                    {formatDateTime(entry.at)}
                  </time>
                </div>
                {entry.note && (
                  <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">
                    {entry.note}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ))}
    </li>
  );
}

export default function RecentActivity({ report, filters, student = false }) {
  const [all, setAll] = useState(false);
  const [extra, setExtra] = useState([]);
  const [failed, setFailed] = useState(false);
  const groups = useMemo(() => groupUpdates(report, extra), [report, extra]);
  const total = student ? 0 : (report.slaPagination?.totalElements ?? 0);
  const incomplete = total > (report.complaints?.length || 0) + extra.length;
  const needsMore =
    incomplete &&
    (all ||
      new Set((report.activity || []).map((e) => e.complaintId)).size < LIMIT);
  useEffect(() => {
    if (!needsMore || failed) return;
    let cancelled = false;
    async function load() {
      const additional = [];
      const { size, totalPages } = report.slaPagination;
      for (let page = 1; page < totalPages; page++) {
        const batch = await dashboardApi.getAdminDashboard({
          ...filters,
          page,
          size,
        });
        if (cancelled) return;
        if (
          batch.slaPagination?.totalElements !== total ||
          !batch.complaints.length
        )
          throw new Error("Activity changed during loading");
        for (const { id, title, status, statusHistory } of batch.complaints) {
          additional.push({ id, title, status, statusHistory });
        }
      }
      setExtra(additional);
    }
    load().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [needsMore, filters, report, failed, total]);
  return (
    <Card className="min-w-0 self-start">
      <CardHeader
        title="Recent Activity"
        action={
          (groups.length > LIMIT || incomplete) && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={all}
              onClick={() => {
                setAll(!all);
                setFailed(false);
              }}
            >
              {all ? "Show less" : "View all activity"}
            </Button>
          )
        }
      />
      {groups.length ? (
        <ol className="divide-y divide-line">
          {groups.slice(0, all ? groups.length : LIMIT).map((group) => (
            <ActivityItem
              key={group.id}
              group={group}
              basePath={student ? "/student/complaints" : "/admin/complaints"}
            />
          ))}
        </ol>
      ) : (
        !needsMore && <CardBody>No status activity is available.</CardBody>
      )}
      {needsMore && (
        <CardBody>
          <p className="text-xs text-ink-soft" role="status">
            {failed
              ? "Could not load older activity."
              : "Loading older activity…"}
          </p>
          {failed && (
            <Button size="sm" variant="ghost" onClick={() => setFailed(false)}>
              Retry
            </Button>
          )}
        </CardBody>
      )}
    </Card>
  );
}
