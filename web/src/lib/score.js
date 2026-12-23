/**
 * Turns "6-1 4-6 7-6(5) RET" into sets, written from the winner's side:
 * { sets: [{ won: 6, lost: 1 }, ...], note: "retired" }. The number in brackets is what the loser of a tie-break scored.
 */
export function parseScore(score = "") {
  const sets = [];
  let note = "";
  for (const part of score.trim().split(/\s+/)) {
    const set = /^\[?(\d+)-(\d+)\]?(?:\((\d+)\))?$/.exec(part);
    if (set) sets.push({ won: Number(set[1]), lost: Number(set[2]), tieBreak: set[3] === undefined ? null : Number(set[3]) });
    else if (/^RET/i.test(part)) note = "retired";
    else if (/^W\/?O/i.test(part)) note = "walkover";
    else if (/^DEF/i.test(part)) note = "default";
  }
  return { sets, note };
}
