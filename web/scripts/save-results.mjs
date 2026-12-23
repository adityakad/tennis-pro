// Saves copies of the API's answers for the pages people open first, so the site has something
// to show while a sleeping server starts.
//   npm run save -- https://tennis-pro-api.onrender.com            write src/saved/*.json
//   npm run save -- --check http://localhost:8080                  fail if they no longer match
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import { isDeepStrictEqual } from "node:util";
import { paths, RIVALRIES } from "../src/lib/paths.js";

const args = process.argv.slice(2);
const check = args.includes("--check");
const base = args.find((a) => !a.startsWith("--"))?.replace(/\/$/, "");
if (!base) {
  console.error("usage: save-results.mjs [--check] <api url>");
  process.exit(2);
}

async function answers(list) {
  const all = {};
  const queue = [...new Set(list)];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let p; (p = queue.shift()); ) {
      const res = await fetch(base + p);
      if (!res.ok) throw new Error(`${p} returned ${res.status}`);
      all[p] = await res.json();
    }
  }));
  return Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)));
}

const tours = ["ATP", "WTA"];
const home = await answers([paths.meta(), ...tours.map(paths.topTen), paths.tournaments({})]);
const stars = new Set([
  ...tours.flatMap((t) => home[paths.topTen(t)].items.map((p) => p.id)),
  ...RIVALRIES.flatMap((r) => [r.p1, r.p2]),
]);
const more = await answers([
  ...tours.map((tour) => paths.rankings({ tour, page: 1 })),
  paths.matches({ page: 1 }),
  ...[...stars].flatMap((id) => [paths.player(id), paths.playerMatches(id, { page: 1 })]),
  ...RIVALRIES.map((r) => paths.headToHead(r.p1, r.p2)),
]);

// Ages change with the calendar, not with the data, so they don't count as a difference.
const ageless = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === "age" ? undefined : x)));

let stale = 0;
for (const [name, fresh] of Object.entries({ home, more })) {
  const file = new URL(`../src/saved/${name}.json`, import.meta.url);
  if (check) {
    const saved = JSON.parse(await readFile(file, "utf8"));
    for (const p of new Set([...Object.keys(saved), ...Object.keys(fresh)])) {
      if (!saved[p] || !fresh[p] || !isDeepStrictEqual(ageless(saved[p]), ageless(fresh[p]))) {
        stale += 1;
        console.error(`out of date: ${p}`);
      }
    }
  } else {
    await writeFile(file, JSON.stringify(fresh) + "\n");
  }
  console.log(`${name}: ${Object.keys(fresh).length} answers`);
}
if (stale) {
  console.error("Saved results differ from the API. Run: npm run save -- <api url>");
  process.exit(1);
}
