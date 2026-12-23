// Plays thousands of rallies without any graphics and checks the ball obeys the rules.
//   npm run check:rally
import assert from "node:assert/strict";
import { BOUNCE, COURT, Rally, difficulty, lineCall, planShot } from "../src/court/rally.js";

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// every shot clears the net, lands where it was aimed, and never goes underground
let lowest = Infinity;
for (let i = 0; i < 4000; i++) {
  const surface = Object.keys(BOUNCE)[i % 3];
  const near = i % 2 ? 1 : -1;
  const from = { x: random() * 8 - 4, y: 0.4 + random() * 1.4, z: near * 12 };
  const to = { x: random() * 8 - 4, z: -near * (6.2 + random() * 4) };
  const shot = planShot({ from, to, speed: 15 + random() * 16, surface, hitZ: -near * 12.4 });
  const touch = shot.at(shot.bounceAt);
  assert.ok(Math.hypot(touch.x - to.x, touch.z - to.z) < 1e-6 && touch.y < 1e-6);
  assert.ok(shot.arriveAt > shot.bounceAt, "it must bounce before it is hit");
  for (let t = 0; t <= shot.arriveAt; t += 0.01) {
    const p = shot.at(t);
    assert.ok(p.y >= 0);
    if (Math.abs(p.z) < 0.15) { lowest = Math.min(lowest, p.y); }
  }
  const hit = shot.at(shot.arriveAt);
  assert.ok(hit.y > 0.2 && hit.y < 4, `hit at ${hit.y.toFixed(2)} m`);
}
assert.ok(lowest > COURT.net, `lowest over the net: ${lowest}`);

// clay bounces higher and slower than grass
const same = { from: { x: 0, y: 1, z: -12 }, to: { x: 0, z: 8 }, speed: 20, hitZ: 12.4 };
const top = (surface) => { const s = planShot({ ...same, surface }); let y = 0; for (let t = s.bounceAt; t < s.arriveAt; t += 0.005) y = Math.max(y, s.at(t).y); return y; };
assert.ok(top("Clay") > top("Hard") && top("Hard") > top("Grass"));

// line calls
assert.equal(lineCall({ x: 0, z: 0 }), Math.round((COURT.singles + 0.033) * 1000));
assert.ok(lineCall({ x: 4.12, z: 3 }) > 0, "touching the line counts as in");
assert.ok(lineCall({ x: 4.2, z: 3 }) < 0);

// a player who always gets there beats everyone, every winner lands in, and one who never moves loses
for (let rank = 10; rank >= 1; rank--) {
  for (let n = 0; n < 40; n++) {
    const heard = [];
    const rally = new Rally({ surface: Object.keys(BOUNCE)[n % 3], random, on: (what, info) => heard.push([what, info]) });
    rally.challenge(rank);
    for (let i = 0; i < 6000 && !rally.over; i++) rally.update(1 / 60, rally.shot?.side === "far" ? rally.shot.at(rally.shot.arriveAt).x : 0);
    const end = heard.at(-1);
    assert.equal(end[0], "winner", `rank ${rank}`);
    assert.ok(end[1].mm > 0 && end[1].mm < 260, `in by ${end[1].mm} mm`);
    assert.equal(heard.filter(([w, i]) => w === "hit" && i.side === "near").length, difficulty(rank).returns);
  }
  const lazy = new Rally({ random });
  lazy.challenge(rank);
  for (let i = 0; i < 9000 && !lazy.over; i++) lazy.update(1 / 60, 9);
  assert.ok(lazy.over && lazy.count === 0);
}

// a slow frame can't break it
const jumpy = new Rally({ random });
for (let i = 0; i < 3000; i++) { jumpy.update(random() * 0.2); assert.ok(Number.isFinite(jumpy.ball.x + jumpy.ball.y + jumpy.ball.z)); }

const time = (rank) => { const r = new Rally({ random }); r.challenge(rank); while (!r.shot) r.update(1 / 60, 0); return r.shot.arriveAt.toFixed(2); };
console.log(`rally ok: lowest ball over the net ${lowest.toFixed(2)} m, time to react ${time(10)}s at No. 10 and ${time(1)}s at No. 1`);
