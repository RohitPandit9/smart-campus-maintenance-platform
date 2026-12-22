import { useCallback, useEffect, useState } from "react";
import { PAGE_SIZE } from "../constants";
import complaintApi from "../services/api/complaintApi";

// Controls use one-based pages. Only the API boundary uses zero-based pages.
export default function useComplaintPage({
  mine = false,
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
    size: PAGE_SIZE,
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
          const data = await complaintApi.getComplaintPage(query, {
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
