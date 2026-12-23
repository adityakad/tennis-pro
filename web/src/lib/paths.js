// Every API path the site asks for. Kept free of browser code so scripts/save-results.mjs can use it too.

function path(base, params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") q.set(k, v);
  });
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export const paths = {
  meta: () => path("/api/meta"),
  topTen: (tour) => path("/api/players", { tour, pageSize: 10 }),
  rankings: ({ tour, page, search }) => path("/api/players", { tour, page, pageSize: 25, search }),
  findPlayers: ({ search, tour }) => path("/api/players", { search, tour, pageSize: 8 }),
  player: (id) => path(`/api/players/${encodeURIComponent(id)}`),
  playerMatches: (id, { surface, page }) => path(`/api/players/${encodeURIComponent(id)}/matches`, { surface, page, pageSize: 15 }),
  matches: (q) => path("/api/matches", { ...q, pageSize: 25 }),
  tournaments: (q) => path("/api/tournaments", q),
  headToHead: (player1, player2) => path("/api/head-to-head", { player1, player2 }),
};

/** Match-ups the site links to by name. */
export const RIVALRIES = [
  { p1: "atp-206173", p2: "atp-207989", label: "Sinner vs Alcaraz" },
  { p1: "wta-214544", p2: "wta-216347", label: "Sabalenka vs Swiatek" },
  { p1: "atp-100644", p2: "atp-104925", label: "Zverev vs Djokovic" },
];
