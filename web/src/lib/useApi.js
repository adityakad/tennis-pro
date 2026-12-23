import { useEffect, useState } from "react";
import { get } from "./api";
import { noteSaved } from "./server";
import home from "../saved/home.json";

// The home page's saved results ship with the site, so it is never empty. The rest load on their own.
let more;
const loadMore = () => (more ??= import("../saved/more.json").then((m) => m.default));

const IDLE = { data: null, error: null, loading: false, slow: false, saved: false };
const start = (path) => {
  if (!path) return IDLE;
  return home[path] ? { ...IDLE, data: home[path], saved: true } : { ...IDLE, loading: true };
};

/**
 * Reads an API path (see paths.js) and returns { data, error, loading, slow, saved }.
 * The API sleeps when idle on free hosting, so if there is a saved copy of the answer it is
 * returned straight away with `saved: true`, and replaced once the API replies. `slow` turns
 * true after 3s with nothing to show. Pass null to ask for nothing.
 */
export function useApi(path) {
  const [state, setState] = useState(() => start(path));

  useEffect(() => {
    if (!path) { setState(IDLE); return; }

    const ctrl = new AbortController();
    let answered = false;
    setState((s) => (home[path] ? start(path) : { ...start(path), data: s.data }));

    loadMore()
      .then((all) => {
        if (all[path] && !answered && !ctrl.signal.aborted) setState({ ...IDLE, data: all[path], saved: true });
      })
      .catch(() => { /* no saved copy: wait for the API */ });

    const timer = setTimeout(() => setState((s) => (s.loading ? { ...s, slow: true } : s)), 3000);

    get(path, { signal: ctrl.signal })
      .then((data) => {
        answered = true;
        if (!ctrl.signal.aborted) setState({ ...IDLE, data });
      })
      .catch((error) => {
        if (!ctrl.signal.aborted) setState((s) => (s.saved ? s : { ...IDLE, error }));
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [path]);

  const { saved } = state;
  useEffect(() => (saved ? noteSaved() : undefined), [saved]);

  return state;
}
