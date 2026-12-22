import {
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_DOT_COLORS,
} from "../../constants";
import cn from "../../utils/cn";

/** Generic pill badge. */
export function Badge({ children, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        className || "bg-mist text-ink-soft border-line",
      )}
    >
      {children}
    </span>
  );
}

/** Coloured complaint-status badge with a status dot (colour is not the only cue). */
export function StatusBadge({ status }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        STATUS_COLORS[status] || "bg-mist text-ink-soft border-line",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          STATUS_DOT_COLORS[status] || "bg-ink-soft",
        )}
        aria-hidden="true"
      />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

/** Coloured priority badge. */
export function PriorityBadge({ priority }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        PRIORITY_COLORS[priority] || "bg-mist text-ink-soft border-line",
      )}
    >
      {PRIORITY_LABELS[priority] || priority}
    </span>
  );
}
