import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Kinetic from "../components/Kinetic";
import { Country, FitText, Status, Surface, TourBadge } from "../components/ui";
import Climb from "../court/Climb";
import Court from "../court/Court";
import { land, strike } from "../court/sound";
import { WORLDS, worldFor } from "../court/worlds";
import { borrowCourt, useCourt } from "../lib/court";
import { formatDate, formatNumber, surname } from "../lib/format";
import { paths, RIVALRIES } from "../lib/paths";
import { parseScore } from "../lib/score";
import { useApi } from "../lib/useApi";

// each Grand Slam has its own court and its own seat in the stadium
const SLAMS = {
  "Roland Garros": { world: "clay", view: "slam0" },
  "Australian Open": { world: "azure", view: "slam1" },
  "US Open": { world: "hard", view: "slam2" },
  Wimbledon: { world: "grass", view: "slam3" },
};

/** The most recent edition of each Grand Slam, with both champions. */
function latestSlams(tournaments) {
  const found = new Map();
  for (const t of tournaments || []) {
    if (t.level !== "G" || !t.champion) continue;
    const slam = found.get(t.name) || { name: t.name, surface: t.surface, date: t.date, champions: {} };
    if (slam.date === t.date || !slam.champions[t.tour]) slam.champions[t.tour] ??= t.champion;
    found.set(t.name, slam);
  }
  return [...found.values()].slice(0, 4);
}

const wide = () => window.innerWidth > 860;

function shortScore(score) {
  const { sets, note } = parseScore(score);
  return [...sets.map((s) => `${s.won}-${s.lost}`), note].filter(Boolean).join(" ");
}

function TopTen({ tour, offset, onPick }) {
  const { data, error, loading, slow } = useApi(paths.topTen(tour));
  const most = data?.items[0]?.points || 1;
  return (
    <section>
      <h3><TourBadge tour={tour} /> <Link to={tour === "ATP" ? "/rankings" : `/rankings?tour=${tour}`}>All 200</Link></h3>
      <Status loading={loading} slow={slow} error={error} rows={10}>
        <ol className="ten">
          {data?.items.map((p, i) => (
            <li key={p.id}>
              <Link
                to={`/players/${p.id}`}
                onPointerEnter={() => onPick(offset + i)}
                onPointerLeave={() => onPick(null)}
                onFocus={() => onPick(offset + i)}
                onBlur={() => onPick(null)}
              >
                <b>{p.rank}</b>
                <span className="ten__name" style={{ "--share": p.points / most }}>{surname(p.name)}</span>
                <span className="ten__points">{formatNumber(p.points)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Status>
    </section>
  );
}

function Rivalry({ stage }) {
  const [pick, setPick] = useState(0);
  const { p1, p2 } = RIVALRIES[pick];
  const { data, error, loading, slow } = useApi(paths.headToHead(p1, p2));
  useEffect(() => { if (stage && data) stage.setArcs(data.matches, data.player1.id); }, [stage, data]);
  const point = (i) => ({ onPointerEnter: () => stage?.pickArc(i), onPointerLeave: () => stage?.pickArc(null) });

  return (
    <div className="panel panel--right">
      <div className="segmented segmented--wrap" role="group" aria-label="Rivalry">
        {RIVALRIES.map((r, i) => <button key={r.label} aria-pressed={i === pick} className={i === pick ? "is-active" : ""} onClick={() => setPick(i)}>{r.label}</button>)}
      </div>
      <Status loading={loading} slow={slow} error={error} rows={5}>
        {data && (
          <>
            <h2 className="versus">
              <span><em>{surname(data.player1.name)}</em> <b>{data.player1Wins}</b></span>
              <span><em>{surname(data.player2.name)}</em> <b>{data.player2Wins}</b></span>
            </h2>
            <p>Every shot over the net is a match since 2025. It leaves the winner's racket and bounces the way that surface makes it bounce.</p>
            <ul className="shots">
              {data.matches.map((m, i) => (
                <li key={m.id} {...point(i)}>
                  <Surface surface={m.surface} />
                  <span>{m.tournament} <small>{m.date.slice(0, 4)}</small></span>
                  <strong>{surname(m.winner.name)}</strong>
                  <span className="shots__score">{shortScore(m.score)}</span>
                </li>
              ))}
            </ul>
            <Link className="btn" to={`/h2h?p1=${p1}&p2=${p2}`}>Open the full head-to-head</Link>
          </>
        )}
      </Status>
    </div>
  );
}

function Slam({ slam }) {
  return (
    <div className="slam">
      <p className="slam__when">{WORLDS[SLAMS[slam.name]?.world || worldFor(slam.surface)].name} court, {formatDate(slam.date, { month: "long", year: "numeric" })}</p>
      <h2><FitText max={300}>{slam.name}</FitText></h2>
      <div className="slam__winners">
        {["ATP", "WTA"].filter((t) => slam.champions[t]).map((t) => (
          <Link key={t} to={`/players/${slam.champions[t].id}`}>
            <TourBadge tour={t} />
            <strong>{slam.champions[t].name}</strong>
            <Country code={slam.champions[t].country} />
          </Link>
        ))}
        <Link className="slam__all" to={`/matches?tournament=${encodeURIComponent(slam.name)}`}>Every match</Link>
      </div>
    </div>
  );
}

export default function Home() {
  const { choice } = useCourt();
  const meta = useApi(paths.meta()).data;
  const atp = useApi(paths.topTen("ATP")).data;
  const wta = useApi(paths.topTen("WTA")).data;
  const tournaments = useApi(paths.tournaments({})).data;
  const slams = useMemo(() => latestSlams(tournaments), [tournaments]);

  const [stage, setStage] = useState(null);
  const [scrolledTo, setAct] = useState("hero");
  const [playing, setPlaying] = useState(false);
  const act = playing ? "hero" : scrolledTo;
  const show = useRef(null);
  const headline = useRef(null);
  const game = useRef(null);

  const slam = act.startsWith("slam-") ? slams[Number(act.slice(5))] : null;
  const world = slam ? SLAMS[slam.name]?.world || worldFor(slam.surface) : act === "rivalry" ? "hard" : choice;

  // which act is on, from the scroll position
  useEffect(() => {
    let waiting = 0;
    const look = () => {
      waiting = 0;
      const line = window.innerHeight * (wide() ? 0.55 : 0.78);
      const now = [...show.current.querySelectorAll("[data-act]")].filter((el) => el.getBoundingClientRect().top <= line).at(-1);
      setAct(now?.dataset.act || "hero");
    };
    const queue = () => { waiting ||= requestAnimationFrame(look); };
    look();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(waiting); window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); };
  }, [slams.length]);

  useEffect(() => { borrowCourt(world); }, [world]);
  useEffect(() => () => borrowCourt(null), []);

  useEffect(() => { if (stage && atp && wta) stage.setTowers(atp.items, wta.items); }, [stage, atp, wta]);
  useEffect(() => {
    if (!stage) return;
    stage.setWorld(world);
    stage.setChapter(slam ? SLAMS[slam.name]?.view || "slam2" : act);
    stage.setShift(!wide() || playing ? 0 : { towers: -0.2, rivalry: 0.2 }[act] ?? 0);
    const facts = meta ? [`${formatNumber(meta.matches)} MATCHES`, `${meta.players} PLAYERS`, "TENNIS PRO"] : ["TENNIS PRO"];
    stage.setBoard(slam ? [slam.name.toUpperCase(), ...Object.values(slam.champions).map((c) => c.name.toUpperCase())] : facts);
  }, [stage, world, act, slam, playing, meta]);

  const hear = useCallback((what, info) => {
    if (what === "hit") strike(info.side === "near" ? 1.1 : 0.95);
    if (what === "bounce") {
      land(WORLDS[document.documentElement.dataset.court]?.surface);
      if (info.mode === "demo" && window.scrollY < window.innerHeight * 0.6) headline.current?.bounce(info.px);
    }
    game.current?.(what, info);
  }, []);

  const steer = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    stage?.pointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const stop = useCallback(() => setPlaying(false), []);

  return (
    <div className="show" ref={show} onPointerMove={playing ? undefined : steer}>
      <div className={`stage ${playing ? "is-playing" : ""}`} onPointerMove={playing ? steer : undefined} onPointerDown={playing ? steer : undefined}>
        <Court world={choice} onStage={setStage} onEvent={hear} />
        {playing && stage && <Climb stage={stage} listen={game} onClose={stop} />}
      </div>

      <section className="act act--hero" data-act="hero">
        <Kinetic ref={headline} lines={[meta ? `${formatNumber(meta.matches)} matches.` : "Every match.", "One court."]} />
        <div className="act__foot">
          <p>
            Rankings, results and rivalries for the top 200 men and women since {meta ? formatDate(meta.firstMatch, { month: "long", year: "numeric" }) : "2025"}.
            Or pick up a racket and climb the top ten yourself.
          </p>
          <div className="act__go">
            {stage && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && <button className="btn btn--ball btn--big" onClick={() => setPlaying(true)}>Take the racket</button>}
            <Link to="/rankings" className="btn btn--big">See the rankings</Link>
          </div>
        </div>
      </section>

      <section className="act" data-act="towers">
        <div className="panel">
          <h2>Two tours, net to net</h2>
          <p>Each tower is a player's ranking points{meta ? `, as of ${formatDate(meta.rankingDates.atp, { day: "numeric", month: "long" })}` : ""}. The wider the name, the more they have.</p>
          <div className="tens">
            <TopTen tour="ATP" offset={0} onPick={(i) => stage?.pickTower(i)} />
            <TopTen tour="WTA" offset={10} onPick={(i) => stage?.pickTower(i)} />
          </div>
        </div>
      </section>

      <section className="act" data-act="rivalry"><Rivalry stage={stage} /></section>

      {slams.map((s, i) => <section key={s.name} className="act act--slam" data-act={`slam-${i}`}><Slam slam={s} /></section>)}

      <section className="act act--end" data-act={`slam-${Math.max(0, slams.length - 1)}`}>
        <Link to="/tournaments" className="btn btn--big">See all {tournaments ? tournaments.length : ""} tournaments</Link>
      </section>
    </div>
  );
}
