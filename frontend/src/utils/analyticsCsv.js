import dashboardApi from "../services/api/dashboardApi";

function cell(value) {
  const text = String(value ?? "");
  const safe =
    typeof value === "string" && /^[\s\uFEFF]*[=+@-]/.test(text)
      ? "'" + text
      : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function downloadReport(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function collectSlaRows(report, filters) {
  const total = report.slaPagination?.totalElements ?? report.slaRecords.length;
  if (total === report.slaRecords.length) return report.slaRecords;
  const rows = [];
  for (let page = 0; rows.length < total; page++) {
    const batch = await dashboardApi.getAnalytics({
      ...filters,
      page,
      size: 500,
    });
    if (
      batch.slaPagination?.totalElements !== total ||
      batch.slaPagination.page !== page ||
      !batch.slaRecords.length
    )
      throw new Error("Report changed");
    rows.push(...batch.slaRecords);
  }
  if (
    rows.length !== total ||
    new Set(rows.map((row) => row.complaint.id)).size !== total
  )
    throw new Error("Report changed");
  return rows;
}
