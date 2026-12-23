import { useSyncExternalStore } from "react";

/*
 * What the site knows about the API server, shared by every page.
 *   quiet   nothing worth saying (it answered quickly, or we only just asked)
 *   waking  asked a while ago, no answer yet
 *   live    answered after a wait; goes quiet again shortly after
 *   down    gave up waiting
 * `saved` counts the parts of the page that are showing saved results.
 */
let state = { status: "quiet", saved: 0 };
const listeners = new Set();
let waiting = 0;
let wakeTimer;
let quietTimer;

const SLOW = 1_500;
const CHEER = 3_500;

function set(next) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function noteAsk() {
  waiting += 1;
  if (waiting === 1) {
    clearTimeout(wakeTimer);
    wakeTimer = setTimeout(() => set({ status: "waking" }), SLOW);
  }
  return () => {
    waiting -= 1;
    if (waiting === 0) clearTimeout(wakeTimer);
  };
}

export function noteAnswer() {
  clearTimeout(wakeTimer);
  if (state.status === "quiet" || state.status === "live") return;
  set({ status: "live" });
  clearTimeout(quietTimer);
  quietTimer = setTimeout(() => set({ status: "quiet" }), CHEER);
}

export function noteGaveUp() {
  clearTimeout(wakeTimer);
  set({ status: "down" });
}

/** Call while a part of the page shows saved results; call the returned function when it no longer does. */
export function noteSaved() {
  set({ saved: state.saved + 1 });
  return () => set({ saved: state.saved - 1 });
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useServer = () => useSyncExternalStore(subscribe, () => state);
