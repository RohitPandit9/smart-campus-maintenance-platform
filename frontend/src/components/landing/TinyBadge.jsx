import { PRIORITY_LABELS, STATUS_LABELS } from "../../constants";
import cn from "../../utils/cn";

/**
 * Extra-small badges used inside the landing-page product previews, where the
 * regular dashboard badges would be too large. Colours follow the reference
 * design: critical/high red, medium amber, low green.
 */

const PRIORITY_TONES = {
  LOW: "bg-green-50 text-green-700",
  MEDIUM: "bg-amber-50 text-amber-700",
  HIGH: "bg-red-50 text-red-600",
  CRITICAL: "bg-red-100 text-red-700",
};

const STATUS_TONES = {
  SUBMITTED: "bg-slate-100 text-slate-600",
  ASSIGNED: "bg-blue-50 text-blue-700",
  ACKNOWLEDGED: "bg-blue-50 text-blue-700",
  IN_PROGRESS: "bg-amber-50 text-amber-700",
  RESOLVED: "bg-green-50 text-green-700",
  VERIFIED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-50 text-red-600",
  REOPENED: "bg-purple-50 text-purple-700",
};

export function TinyPriorityBadge({ priority }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-semibold",
        PRIORITY_TONES[priority] || "bg-slate-100 text-slate-600",
      )}
    >
      {PRIORITY_LABELS[priority] || priority}
    </span>
  );
}

export function TinyStatusBadge({ status }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-semibold",
        STATUS_TONES[status] || "bg-slate-100 text-slate-600",
      )}
    >
      {STATUS_LABELS[status] || status}
    </span>
  );
}
