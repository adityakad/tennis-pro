import { noteAnswer, noteAsk, noteGaveUp } from "./server";

// Full URL of the API, e.g. https://tennis-pro-api.onrender.com. A bare host gets https:// added.
const RAW = (import.meta.env.VITE_API_URL || "http://localhost:5232").replace(/\/$/, "");
const BASE = /^https?:\/\//.test(RAW) ? RAW : `https://${RAW}`;

// A sleeping server can refuse a few requests while it starts, so keep asking for this long.
const PATIENCE = 75_000;
const PAUSE = 3_000;
const STARTING = [0, 502, 503, 504];

export class ApiError extends Error {
  constructor(status, title, detail) {
    super(detail || title || `Request failed (${status})`);
    this.status = status;
    this.title = title;
  }
}

async function ask(path, signal) {
  let res;
  try {
    res = await fetch(BASE + path, { signal, headers: { Accept: "application/json" } });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "Can't reach the API", "The server might be offline. Try again in a moment.");
  }

  if (!res.ok) {
    let body = {};
    try { body = await res.json(); } catch { /* not JSON */ }
    const detail = body.errors ? Object.values(body.errors).flat().join(" ") : body.detail;
    throw new ApiError(res.status, body.title, detail);
  }
  return res.json();
}

const wait = (ms, signal) => new Promise((resolve, reject) => {
  const stop = () => { clearTimeout(t); reject(signal.reason); };
  const t = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
  signal?.addEventListener("abort", stop, { once: true });
});

/** GET a JSON resource from the API, waiting for the server to start if it is asleep. */
export async function get(path, { signal } = {}) {
  const started = Date.now();
  const settle = noteAsk();
  try {
    for (;;) {
      try {
        const data = await ask(path, signal);
        noteAnswer();
        return data;
      } catch (err) {
        if (err.name === "AbortError") throw err;
        if (!STARTING.includes(err.status)) { noteAnswer(); throw err; }
        if (!navigator.onLine || Date.now() - started > PATIENCE) { noteGaveUp(); throw err; }
        await wait(PAUSE, signal);
      }
    }
  } finally {
    settle();
  }
}

export const API_DOCS_URL = `${BASE}/swagger`;
