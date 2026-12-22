import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Small data-fetching hook that handles loading / data / error states.
 *
 *   const { data, loading, error, reload } = useAsync(() => complaintApi.getMyComplaints());
 *
 * The loader is re-run whenever one of `deps` changes. Each run gets a
 * monotonically increasing sequence number; only the latest run may commit
 * state, so stale responses cannot overwrite newer results and no state is
 * written after unmount.
 */
export default function useAsync(loader, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
    };
  }, []);

  const run = useCallback(async () => {
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (mountedRef.current && requestSeqRef.current === seq) {
        setData(result);
      }
      return result;
    } catch (err) {
      if (mountedRef.current && requestSeqRef.current === seq) {
        setError(err);
      }
      return null;
    } finally {
      if (mountedRef.current && requestSeqRef.current === seq) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { data, loading, error, reload: run, setData };
}
