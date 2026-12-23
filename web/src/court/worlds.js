/*
 * The courts. Visitors choose between the first three; `azure` only appears in the Grand Slam tour.
 *   kind   0 brushed clay, 1 acrylic hard court, 2 mown grass
 *   sun    where the light comes from
 *   night  0 is day, 1 is a floodlit night session
 */
export const WORLDS = {
  clay: {
    name: "Clay", surface: "Clay", kind: 0, night: 0, sun: [-0.8, 0.42, -0.45], shade: 0.42,
    court: "#cf5a2c", around: "#bd4d23", wall: "#0c4a37", sky: "#d8623f", horizon: "#ffd28f", light: "#ffd9a8", dust: "#e58a55", stand: "#23443a",
    crowd: ["#fff3df", "#f3d2a4", "#e8785a", "#3a6fb0", "#29493c", "#f7e27c"],
  },
  hard: {
    name: "Hard", surface: "Hard", kind: 1, night: 1, sun: [0.3, 0.9, 0.2], shade: 0,
    court: "#2257c9", around: "#153a94", wall: "#0a1a45", sky: "#060b1f", horizon: "#1c2c63", light: "#dfe9ff", dust: "#a9c4ff", stand: "#0c1430",
    crowd: ["#51628f", "#8a9ac4", "#33426d", "#c3cde8", "#6b4f7f", "#27355e"],
  },
  grass: {
    name: "Grass", surface: "Grass", kind: 2, night: 0, sun: [0.55, 0.72, -0.4], shade: 0,
    court: "#5aa245", around: "#4b8f3b", wall: "#173f2a", sky: "#5aa7e0", horizon: "#e9f4fb", light: "#ffffff", dust: "#b9d88c", stand: "#2b5a41",
    crowd: ["#ffffff", "#f1ecdf", "#c9b6e4", "#5b3b8c", "#dfe8ef", "#f6d6d0"],
  },
  azure: {
    name: "Hard", surface: "Hard", kind: 1, night: 0, sun: [-0.35, 0.9, 0.3], shade: 0,
    court: "#1f86d6", around: "#1565b4", wall: "#0d2f63", sky: "#2f9be8", horizon: "#d9f2ff", light: "#ffffff", dust: "#cfeaff", stand: "#184a80",
    crowd: ["#ffffff", "#ffd84d", "#56b7f0", "#f58f6c", "#e9f4ff", "#2d6fb4"],
  },
};

export const CHOICES = ["clay", "hard", "grass"];
export const worldFor = (surface) => ({ Clay: "clay", Hard: "hard", Grass: "grass" })[surface] || "hard";
