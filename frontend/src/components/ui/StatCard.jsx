import Card from "./Card.jsx";
import cn from "../../utils/cn";

const TONES = {
  teal: "bg-teal-soft text-teal",
  blue: "bg-blue-50 text-blue-600",
  amber: "bg-amber-50 text-amber-600",
  green: "bg-emerald-50 text-emerald-600",
  red: "bg-red-50 text-red-600",
  slate: "bg-mist text-ink-soft",
  purple: "bg-purple-50 text-purple-600",
};

/** KPI tile: icon + label + value + optional helper text. */
export default function StatCard({
  icon: Icon,
  label,
  value,
  helper,
  tone = "teal",
}) {
  return (
    <Card className="flex items-center gap-4 px-5 py-4">
      {Icon && (
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg",
            TONES[tone] || TONES.teal,
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-soft">{label}</p>
        <p className="tabular text-2xl font-semibold text-ink">{value}</p>
        {helper && <p className="text-xs text-ink-soft/70">{helper}</p>}
      </div>
    </Card>
  );
}
