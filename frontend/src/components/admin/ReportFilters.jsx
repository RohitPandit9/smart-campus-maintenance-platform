import { useState } from "react";
import Button from "../ui/Button";
import AnalyticsFilters from "./AnalyticsFilters";
import {
  EMPTY_ANALYTICS_FILTERS,
  getAnalyticsDateRangeError,
} from "../../utils/analytics";
const presets = ["Today", "Last 7 days", "Last 30 days", "This month"];
function dateRange(label) {
  const to = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const start = new Date(to + "T00:00:00Z");
  if (label === "This month") start.setUTCDate(1);
  else
    start.setUTCDate(
      start.getUTCDate() -
        (label === "Last 7 days" ? 6 : label === "Last 30 days" ? 29 : 0),
    );
  return { from: start.toISOString().slice(0, 10), to };
}

export default function ReportFilters({ filters, apply }) {
  const [advanced, setAdvanced] = useState(false);
  const dateRangeError = getAnalyticsDateRangeError(filters);
  const applied = Object.values(filters).filter(Boolean).length;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((label) => {
          const range = dateRange(label);
          const active = range.from === filters.from && range.to === filters.to;
          return (
            <Button
              key={label}
              size="sm"
              variant={active ? "primary" : "secondary"}
              aria-pressed={active}
              onClick={() => apply(range)}
            >
              {label}
            </Button>
          );
        })}
        <Button
          size="sm"
          variant="secondary"
          aria-expanded={advanced}
          aria-controls="advanced-filters"
          onClick={() => setAdvanced(!advanced)}
        >
          Advanced filters {applied > 0 && "(" + applied + ")"}
        </Button>
        {!advanced && applied > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => apply(EMPTY_ANALYTICS_FILTERS)}
          >
            Reset filters
          </Button>
        )}
      </div>
      <div id="advanced-filters" hidden={!advanced}>
        <AnalyticsFilters
          filters={filters}
          onChange={(key, value) => apply({ [key]: value })}
          onReset={() => apply(EMPTY_ANALYTICS_FILTERS)}
        />
      </div>
      {!advanced && dateRangeError && <p role="alert">{dateRangeError}</p>}
    </>
  );
}
