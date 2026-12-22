import { Fragment, useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import toast from "react-hot-toast";
import Card, { CardHeader, CardBody } from "../ui/Card";
import Button from "../ui/Button";
import DirectoryPagination from "../ui/DirectoryPagination";
import { formatDateTime, formatDurationMs } from "../../utils/date";
import { downloadReport, collectSlaRows } from "../../utils/analyticsCsv";
import cn from "../../utils/cn";

const SLA_STATUS_LABELS = {
  ON_TRACK: "On track",
  ACKNOWLEDGEMENT_BREACHED: "Acknowledgement breached",
  RESOLUTION_BREACHED: "Resolution breached",
  COMPLETED_WITHIN_SLA: "Completed within SLA",
  COMPLETED_AFTER_SLA: "Completed after SLA",
  INCOMPLETE_DATA: "Incomplete data",
  NOT_APPLICABLE: "Not applicable",
};

const SLA_STATUS_CLASSES = {
  ON_TRACK: "border-green-200 bg-green-50 text-green-700",
  ACKNOWLEDGEMENT_BREACHED: "border-red-200 bg-red-50 text-red-700",
  RESOLUTION_BREACHED: "border-red-200 bg-red-50 text-red-700",
  COMPLETED_WITHIN_SLA: "border-green-200 bg-green-50 text-green-700",
  COMPLETED_AFTER_SLA: "border-amber-200 bg-amber-50 text-amber-700",
  INCOMPLETE_DATA: "border-amber-200 bg-amber-50 text-amber-700",
  NOT_APPLICABLE: "border-slate-200 bg-slate-50 text-slate-600",
};

function percentage(value) {
  return value == null ? "—" : `${Math.round(value)}%`;
}

function formatRemaining(value) {
  if (value == null) return "—";
  if (value === 0) return "Due now";
  const totalMinutes = Math.ceil(Math.abs(value) / 60000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const duration = days
    ? `${days}d ${hours}h`
    : hours
      ? `${hours}h ${minutes}m`
      : `${minutes}m`;
  return value < 0 ? `Overdue by ${duration}` : `${duration} remaining`;
}

function SlaStatus({ status }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-normal rounded-full border px-2.5 py-1 text-xs font-medium",
        SLA_STATUS_CLASSES[status] || SLA_STATUS_CLASSES.INCOMPLETE_DATA,
      )}
    >
      {SLA_STATUS_LABELS[status] || status}
    </span>
  );
}

const departmentHeaders = [
  "Department",
  "Total",
  "Pending",
  "Resolved",
  "Avg. resolution",
  "SLA compliance",
  "Overdue",
];
function metrics(d) {
  return [
    d.department,
    d.total,
    d.pending,
    d.resolved,
    d.averageResolutionHours == null
      ? "—"
      : formatDurationMs(d.averageResolutionHours * 36e5),
    percentage(d.slaComplianceRate),
    d.overdue,
  ];
}
export function DepartmentPerformance({ rows }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const pages = Math.ceil(rows.length / size);
  const current = Math.min(page, pages) || 1;
  return (
    <Card className="@container min-w-0 overflow-hidden">
      <CardHeader
        title="Department Performance"
        subtitle="Compliance excludes completed cases with missing SLA timestamps."
        action={
          rows.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              aria-label="Export department CSV"
              onClick={() =>
                downloadReport(
                  "department-performance",
                  departmentHeaders,
                  rows.map(metrics),
                )
              }
            >
              <Download size={14} />
              CSV
            </Button>
          )
        }
      />
      {rows.length ? (
        <>
          <table className="block w-full table-fixed text-left text-xs text-ink-soft @min-[680px]:table">
            <thead className="hidden bg-cream @min-[680px]:table-header-group">
              <tr>
                {departmentHeaders.map((name, i) => (
                  <th
                    key={name}
                    className={cn(
                      "px-2 py-3",
                      i === 0
                        ? "w-[23%] pl-4"
                        : i === 4 || i === 5
                          ? "w-[17%]"
                          : "",
                    )}
                  >
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="block divide-y divide-line @min-[680px]:table-row-group">
              {rows.slice((current - 1) * size, current * size).map((d) => (
                <tr
                  key={d.departmentId || d.department}
                  className="grid grid-cols-2 gap-3 p-4 hover:bg-cream/50 @min-[680px]:table-row"
                >
                  {metrics(d).map((v, i) => (
                    <td
                      key={departmentHeaders[i]}
                      className={cn(
                        "[overflow-wrap:anywhere] @min-[680px]:px-2 @min-[680px]:py-4",
                        i === 0 &&
                          "col-span-2 font-semibold text-ink @min-[680px]:pl-4!",
                        i === 6 && v > 0 && "font-semibold text-red-700",
                      )}
                    >
                      {i > 0 && (
                        <span className="block font-normal text-ink-soft @min-[680px]:hidden">
                          {departmentHeaders[i]}
                        </span>
                      )}
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <DirectoryPagination
            noun="department"
            total={rows.length}
            current={current}
            pages={pages}
            size={size}
            setSize={setSize}
            setPage={setPage}
          />
        </>
      ) : (
        <CardBody>No department data is available.</CardBody>
      )}
    </Card>
  );
}

function timestamps({ complaint, assessment: a }) {
  return {
    Submitted: complaint.createdAt,
    Acknowledged: a.acknowledgedAt,
    "Acknowledgement deadline": a.acknowledgementDeadlineAt,
    Resolved: a.resolvedAt,
    "Resolution deadline": a.resolutionDeadlineAt,
  };
}
export function SlaMonitoring({
  report,
  filters,
  page,
  size,
  setPage,
  setSize,
  busy,
}) {
  const [expanded, setExpanded] = useState(null);
  const [exporting, setExporting] = useState(false);
  const total = report.slaPagination?.totalElements ?? report.slaRecords.length;
  const pages = Math.ceil(total / size);
  const rows = report.slaPagination
    ? report.slaRecords
    : report.slaRecords.slice((page - 1) * size, page * size);
  async function exportRows() {
    setExporting(true);
    try {
      const all = await collectSlaRows(report, filters);
      downloadReport(
        "complaint-sla",
        [
          "Complaint ID",
          "Title",
          "Department",
          "SLA status",
          "Remaining (ms)",
          ...Object.keys(timestamps(all[0])),
        ],
        all.map((r) => [
          r.complaint.id,
          r.complaint.title,
          r.department,
          SLA_STATUS_LABELS[r.assessment.status] || r.assessment.status,
          r.assessment.remainingTimeMs,
          ...Object.values(timestamps(r)),
        ]),
      );
    } catch {
      toast.error(
        "Could not export the complete report. Refresh and try again.",
      );
    } finally {
      setExporting(false);
    }
  }
  return (
    <Card className="@container min-w-0 overflow-hidden">
      <CardHeader
        title="Complaint SLA Monitoring"
        subtitle="Expand a complaint to see deadlines and timestamps. Reopened complaints restart their SLA cycle."
        action={
          total > 0 && (
            <Button
              size="sm"
              variant="secondary"
              aria-label="Export SLA CSV"
              disabled={busy}
              loading={exporting}
              onClick={exportRows}
            >
              <Download size={14} />
              CSV
            </Button>
          )
        }
      />
      {total ? (
        <>
          <table
            aria-busy={busy}
            className="block w-full table-fixed text-left text-xs text-ink-soft @min-[700px]:table"
          >
            <thead className="hidden bg-cream @min-[700px]:table-header-group">
              <tr>
                <th className="w-[32%] p-4">Complaint</th>
                <th className="w-[21%]">Department</th>
                <th className="w-[23%]">SLA status</th>
                <th>Remaining</th>
                <th className="w-12">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-line @min-[700px]:table-row-group">
              {rows.map((r) => {
                const { complaint: c, department, assessment: a } = r;
                const open = expanded === c.id;
                return (
                  <Fragment key={c.id}>
                    <tr className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 hover:bg-cream/50 @min-[700px]:table-row [overflow-wrap:anywhere]">
                      <td className="@min-[700px]:p-4">
                        <span className="font-mono font-semibold text-teal">
                          {c.id}
                        </span>
                        <p className="mt-1 font-medium text-ink">{c.title}</p>
                      </td>
                      <td className="col-span-2 row-start-2 pr-3">
                        {department}
                      </td>
                      <td className="col-span-2 row-start-3 pr-2">
                        <SlaStatus status={a.status} />
                      </td>
                      <td className="col-span-2 row-start-4">
                        {a.status.startsWith("COMPLETED_")
                          ? "Completed"
                          : formatRemaining(a.remainingTimeMs)}
                      </td>
                      <td className="col-start-2 row-start-1">
                        <Button
                          aria-expanded={open}
                          aria-label={"SLA details for " + c.id}
                          size="sm"
                          variant="ghost"
                          onClick={() => setExpanded(open ? null : c.id)}
                        >
                          <ChevronDown
                            size={16}
                            className={open ? "rotate-180" : ""}
                          />
                        </Button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="block bg-cream @min-[700px]:table-row">
                        <td
                          colSpan={5}
                          className="block p-4 @min-[700px]:table-cell"
                        >
                          <dl className="grid gap-4 @sm:grid-cols-2 @2xl:grid-cols-3">
                            {Object.entries(timestamps(r)).map(
                              ([label, time]) => (
                                <div key={label}>
                                  <dt>{label}</dt>
                                  <dd className="mt-1 font-medium text-ink">
                                    {formatDateTime(time)}
                                  </dd>
                                </div>
                              ),
                            )}
                          </dl>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          <fieldset disabled={busy} className="min-w-0">
            <DirectoryPagination
              noun="complaint"
              total={total}
              current={page}
              pages={pages}
              size={size}
              setSize={setSize}
              setPage={setPage}
            />
          </fieldset>
        </>
      ) : (
        <CardBody>No complaints match the current filters.</CardBody>
      )}
    </Card>
  );
}
