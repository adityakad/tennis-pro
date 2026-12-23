import { useSyncExternalStore } from "react";
import { CHOICES } from "../court/worlds";

/*
 * Which court the site is on. The visitor's choice is remembered; the home page can borrow the
 * court for a while (the Grand Slam tour visits four) and hand it back.
 */
const KEY = "court";
let choice = CHOICES.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : "clay";
let borrowed = null;
let state = { choice, court: choice };
const listeners = new Set();

function publish() {
  state = { choice, court: borrowed || choice };
  document.documentElement.dataset.court = state.court;
  listeners.forEach((l) => l());
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Changes court. Where the browser can, the new one spreads out from the point that was clicked. */
export function chooseCourt(next, from) {
  const change = () => { choice = next; localStorage.setItem(KEY, next); publish(); };
  if (!from || calm() || !document.startViewTransition || document.querySelector(".stage")) { change(); return; }
  const root = document.documentElement;
  root.style.setProperty("--from-x", `${from.x}px`);
  root.style.setProperty("--from-y", `${from.y}px`);
  root.classList.add("is-changing-court");
  document.startViewTransition(change).finished.finally(() => root.classList.remove("is-changing-court"));
}

export function borrowCourt(name) {
  if (borrowed === name) return;
  borrowed = name;
  publish();
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useCourt = () => useSyncExternalStore(subscribe, () => state);
publish();
