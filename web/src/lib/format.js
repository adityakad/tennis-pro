export const ROUND_LABELS = {
  F: "Final",
  SF: "Semi-final",
  QF: "Quarter-final",
  R16: "Round of 16",
  R32: "Round of 32",
  R64: "Round of 64",
  R128: "Round of 128",
  RR: "Round robin",
};

export const LEVEL_LABELS = {
  G: "Grand Slam",
  M: "Masters 1000",
  PM: "WTA 1000",
  P: "WTA 500",
  F: "Tour Finals",
  A: "Tour",
  I: "WTA 250",
  D: "Team event",
  "50+H": "Team event",
};

export const SURFACES = ["Hard", "Clay", "Grass"];

export const HAND = { R: "Right-handed", L: "Left-handed", U: "—" };

export function formatDate(iso, opts = { day: "numeric", month: "short", year: "numeric" }) {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", opts);
}

export const formatNumber = (n) => (n ?? 0).toLocaleString("en-GB");

/** "Felix Auger Aliassime" -> ["Felix", "Auger Aliassime"] */
export function splitName(name = "") {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? [first, rest.join(" ")] : ["", first];
}
export const surname = (name) => splitName(name)[1];
