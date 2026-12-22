import { useCallback, useEffect, useState } from "react";
import { PAGE_SIZE } from "../constants";
import complaintApi from "../services/api/complaintApi";

const studentGroups = {
  PENDING: ["SUBMITTED", "ASSIGNED", "REOPENED"],
  COMPLETED: ["RESOLVED", "VERIFIED"],
};

// The API accepts one status. Merge the sorted prefixes before slicing the
// requested page so interleaved statuses don't lose or duplicate rows.
async function getPage(query, options) {
  const statuses = options.mine && studentGroups[query.status];
  if (!statuses) return complaintApi.getComplaintPage(query, options);
  const start = query.page * query.size;
  const end = start + query.size;
  const batches = await Promise.all(
    statuses.map(async (status) => {
      const rows = [];
      let page = 0;
      let result;
      do {
        result = await complaintApi.getComplaintPage(
          { ...query, status, page, size: Math.min(end, 100) },
          options,
        );
        rows.push(...result.content);
        page++;
      } while (
        rows.length < end &&
        page < result.totalPages &&
        !options.signal.aborted
      );
      return { rows, total: result.totalElements };
    }),
  );
  const totalElements = batches.reduce((sum, batch) => sum + batch.total, 0);
  const direction = query.sortDir === "asc" ? 1 : -1;
  const sorted = batches
    .flatMap((batch) => batch.rows)
    .sort(
      (a, b) =>
        direction * (Date.parse(a.createdAt) - Date.parse(b.createdAt)) ||
        b.id.localeCompare(a.id),
    );
  return {
    content: sorted.slice(start, end),
    totalElements,
    totalPages: Math.ceil(totalElements / query.size),
  };
}

// Controls use one-based pages. Only the API boundary uses zero-based pages.
export default function useComplaintPage({
  mine = false,
  size = PAGE_SIZE,
  page,
  setPage,
  search,
  sort,
  ...filters
}) {
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const [result, setResult] = useState({});
  const params = {
    page: page - 1,
    size,
    search: search.trim() || undefined,
    sortBy: sort.startsWith("priority") ? "priority" : "createdAt",
    sortDir: ["oldest", "date-oldest", "priority-high"].includes(sort)
      ? "asc"
      : "desc",
    includeAssignmentCounts: mine ? undefined : true,
  };
  for (const [key, value] of Object.entries(filters)) {
    if (value && value !== "ALL") params[key] = value;
  }
  const key = JSON.stringify(params);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const query = JSON.parse(key);
    const timer = setTimeout(
      async () => {
        try {
          const data = await getPage(query, {
            mine,
            signal,
          });
          if (signal.aborted) return;
          const last = Math.max(1, data.totalPages);
          if (page > last) {
            setPage(last);
            return;
          }
          setResult({ key, revision, data });
        } catch (error) {
          if (!signal.aborted) setResult({ key, revision, error });
        }
      },
      query.search ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, mine, page, setPage, revision]);

  const loading = result.key !== key || result.revision !== revision;
  const data = loading ? null : result.data;
  return {
    reload,
    loading,
    error: loading ? null : result.error,
    rows: data?.content || [],
    total: data?.totalElements ?? 0,
    pageCount: data?.totalPages ?? 0,
    assignmentCounts: data?.assignmentCounts || {},
  };
}
