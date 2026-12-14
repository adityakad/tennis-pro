// Render's blueprint passes a bare host ("tennis-pro-api.onrender.com"); local dev passes a full URL.
const RAW = (import.meta.env.VITE_API_URL || "http://localhost:5232").replace(/\/$/, "");
const BASE = /^https?:\/\//.test(RAW) ? RAW : `https://${RAW}`;

export class ApiError extends Error {
  constructor(status, title, detail) {
    super(detail || title || `Request failed (${status})`);
    this.status = status;
    this.title = title;
  }
}

/** GET a JSON resource from the API. `params` with empty values are dropped. */
export async function get(path, params = {}, { signal } = {}) {
  const url = new URL(BASE + path);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  });

  let res;
  try {
    res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "Can't reach the API", "The server might be starting up or offline. Try again in a moment.");
  }

  if (!res.ok) {
    let body = {};
    try { body = await res.json(); } catch { /* not JSON */ }
    const detail = body.errors ? Object.values(body.errors).flat().join(" ") : body.detail;
    throw new ApiError(res.status, body.title, detail);
  }
  return res.json();
}

export const api = {
  meta: (o) => get("/api/meta", {}, o),
  players: (q, o) => get("/api/players", q, o),
  player: (id, o) => get(`/api/players/${encodeURIComponent(id)}`, {}, o),
  playerMatches: (id, q, o) => get(`/api/players/${encodeURIComponent(id)}/matches`, q, o),
  matches: (q, o) => get("/api/matches", q, o),
  tournaments: (q, o) => get("/api/tournaments", q, o),
  headToHead: (p1, p2, o) => get("/api/head-to-head", { player1: p1, player2: p2 }, o),
};

export const API_DOCS_URL = `${BASE}/swagger`;
