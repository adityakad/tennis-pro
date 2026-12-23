import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths, RIVALRIES } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { surname } from "../lib/format";
import PlayerPicker from "../components/PlayerPicker";
import { Country, FitText, MatchBoard, Status, Surface } from "../components/ui";

/** The rivalry from the side of the court: each match is a shot from the winner's racket. */
function Shots({ data, pick, onPick }) {
  const total = data.matches.length;
  return (
    <svg className="rally-chart" viewBox="0 0 1000 330" role="img" aria-label={`${data.player1.name} ${data.player1Wins}, ${data.player2.name} ${data.player2Wins}`}>
      <path className="rally-chart__floor" d="M20 292H980" />
      <path className="rally-chart__net" d="M500 292V214" />
      {[...data.matches].reverse().map((m, i) => {
        const left = m.winner.id === data.player1.id;
        const back = total === 1 ? 0.5 : i / (total - 1);
        const from = 60 + back * 170;
        const lands = 640 + ((i * 67) % 190);
        const top = 24 + ((i * 53) % 90);
        const kick = { Clay: 78, Hard: 54, Grass: 26 }[m.surface] || 54;
        const x = (v) => (left ? v : 1000 - v);
        const d = `M${x(from)} 226Q${x((from + lands) / 2)} ${top * 2 - 130} ${x(lands)} 292Q${x(lands + 60)} ${292 - kick * 2} ${x(lands + 120)} ${292 - kick * 0.7}`;
        return (
          <g key={m.id} className={`shot shot--${m.surface.toLowerCase()} ${pick && pick !== m.id ? "is-dim" : ""}`} style={{ "--i": i }} onPointerEnter={() => onPick(m.id)} onPointerLeave={() => onPick(null)}>
            <path className="shot__reach" d={d} />
            <path className="shot__path" d={d} pathLength="1" />
            <circle className="shot__mark" cx={x(lands)} cy="292" r="6" />
          </g>
        );
      })}
    </svg>
  );
}

function Result({ p1, p2 }) {
  const { data, error, loading, slow } = useApi(paths.headToHead(p1, p2));
  const [pick, setPick] = useState(null);
  return (
    <Status loading={loading} slow={slow} error={error} rows={3}>
      {data && (
        <>
          <section className="duel">
            {[[data.player1, data.player1Wins, data.player2Wins], [data.player2, data.player2Wins, data.player1Wins]].map(([p, won, lost]) => (
              <Link key={p.id} to={`/players/${p.id}`} className={`duel__side ${won > lost ? "is-ahead" : ""}`}>
                <FitText max={120}>{surname(p.name)}</FitText>
                <small>No. {p.rank} <Country code={p.country} /></small>
                <b>{won}</b>
              </Link>
            ))}
          </section>

          {data.matches.length === 0 ? (
            <p className="empty">These two haven't played each other in 2025–26.</p>
          ) : (
            <>
              <section className="block">
                <Shots data={data} pick={pick} onPick={setPick} />
                <ul className="split">
                  {data.player1BySurface.map((s) => (
                    <li key={s.surface}><Surface surface={s.surface} /> <strong>{s.wins}–{s.losses}</strong></li>
                  ))}
                  <li className="split__note">Each shot is a match. It starts on the winner's side.</li>
                </ul>
              </section>
              <ul className="scores">
                {data.matches.map((m) => <MatchBoard key={m.id} match={m} onPointerEnter={() => setPick(m.id)} onPointerLeave={() => setPick(null)} data-on={pick === m.id || undefined} />)}
              </ul>
            </>
          )}
        </>
      )}
    </Status>
  );
}

export default function HeadToHead() {
  const [params, setParams] = useSearchParams();
  const p1Id = params.get("p1") || "";
  const p2Id = params.get("p2") || "";
  const p1 = useApi(p1Id ? paths.player(p1Id) : null).data;
  const p2 = useApi(p2Id ? paths.player(p2Id) : null).data;

  const set = (key) => (player) => {
    const next = { p1: p1Id, p2: p2Id, [key]: player.id };
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)));
  };

  const tourMismatch = p1 && p2 && p1.tour !== p2.tour;

  return (
    <>
      <header className="page-head">
        <h1><FitText max={190}>Head-to-head</FitText></h1>
        <p>Pick two players on the same tour and see who owns the rivalry.</p>
      </header>

      <div className="pickers">
        <PlayerPicker label="Player 1" value={p1} onChange={set("p1")} tour={p2?.tour} />
        <span className="pickers__net" aria-hidden="true" />
        <PlayerPicker label="Player 2" value={p2} onChange={set("p2")} tour={p1?.tour} />
      </div>

      {tourMismatch && <p className="notice">Players are on different tours, so they can't have played each other.</p>}
      {p1Id && p2Id && p1Id === p2Id && <p className="notice">Pick two different players.</p>}
      {p1Id && p2Id && p1Id !== p2Id && !tourMismatch && <Result key={`${p1Id}${p2Id}`} p1={p1Id} p2={p2Id} />}
      {(!p1Id || !p2Id) && (
        <div className="suggestions">
          {RIVALRIES.map((r) => <Link key={r.label} className="btn btn--big" to={`/h2h?p1=${r.p1}&p2=${r.p2}`}>{r.label}</Link>)}
        </div>
      )}
    </>
  );
}
