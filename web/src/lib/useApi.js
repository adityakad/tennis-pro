import { useEffect, useState } from "react";

/**
 * Runs `fetcher(signal)` whenever `deps` change.
 * Returns { data, error, loading, slow }. `slow` turns true after 3s, which on free
 * hosting usually means the API is waking up from sleep.
 */
export function useApi(fetcher, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true, slow: false });

  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null, slow: false }));
    const timer = setTimeout(() => setState((s) => (s.loading ? { ...s, slow: true } : s)), 3000);

    fetcher(ctrl.signal)
      .then((data) => setState({ data, error: null, loading: false, slow: false }))
      .catch((error) => {
        if (error.name !== "AbortError") setState({ data: null, error, loading: false, slow: false });
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
