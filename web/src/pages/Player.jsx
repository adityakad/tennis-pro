import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { paths } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { formatDate, formatNumber, HAND, splitName, SURFACES } from "../lib/format";
import { Country, FitText, MatchBoard, Pager, Segmented, Status, TourBadge } from "../components/ui";

/** Half a court seen from above, painted in from the baseline as far as the win rate goes. */
function SurfaceCourt({ record }) {
  const deep = 118 * (record.winRate / 100);
  return (
    <li className={`gauge gauge--${record.surface.toLowerCase()}`}>
      <svg viewBox="0 0 110 134" aria-hidden="true">
        <rect className="gauge__out" width="110" height="134" rx="4" />
        <rect className="gauge__in" x="8" y={126 - deep} width="94" height={deep} style={{ "--deep": `${deep}px` }} />
        <g className="gauge__lines"><path d="M8 126V8h94v118zM20 126V8M90 126V8M20 62h70M55 8v54M55 126v-5" /></g>
      </svg>
      <p><strong>{record.winRate}%</strong> <span>{record.surface}</span></p>
      <p className="gauge__count">{record.wins} won, {record.losses} lost</p>
    </li>
  );
}

/** Recent results as balls at the baseline: wins land in, losses land out. */
function Form({ results }) {
  const last = [...results].reverse();
  return (
    <figure className="form">
      <svg viewBox={`0 0 ${last.length * 40 + 20} 116`} role="img" aria-label={`Last ${last.length} matches, oldest first: ${last.map((r) => (r === "W" ? "won" : "lost")).join(", ")}`}>
        <rect className="form__in" width="100%" height="66" />
        <path className="form__line" d={`M0 66H${last.length * 40 + 20}`} />
        {last.map((r, i) => (
          <g key={i} className={`form__ball form__ball--${r === "W" ? "in" : "out"}`} style={{ "--i": i }} transform={`translate(${30 + i * 40} ${r === "W" ? 26 + ((i * 17) % 3) * 8 : 92})`}>
            <circle r="9" /><path d="M-6.5 -6C-1 -3 -1 3 -6.5 6M6.5 -6C1 -3 1 3 6.5 6" />
          </g>
        ))}
      </svg>
      <figcaption>Last {last.length} matches, newest on the right. Wins land in, losses land out.</figcaption>
    </figure>
  );
}

function PlayerMatches({ id }) {
  const [surface, setSurface] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, slow } = useApi(paths.playerMatches(id, { surface, page }));

  return (
    <section className="block">
      <header className="block__head">
        <h2>Matches</h2>
        <Segmented label="Surface" value={surface} options={[{ value: "", label: "All" }, ...SURFACES]} onChange={(s) => { setSurface(s); setPage(1); }} />
      </header>
      <Status loading={loading} slow={slow} error={error} rows={6}>
        {data?.items.length === 0 ? (
          <p className="empty">No matches on this surface against other top-200 players.</p>
        ) : (
          <ul className="scores">{data?.items.map((m) => <MatchBoard key={m.id} match={m} perspective={id} />)}</ul>
        )}
        <Pager page={page} totalPages={data?.totalPages} onPage={setPage} />
      </Status>
    </section>
  );
}

export default function Player() {
  const { id } = useParams();
  const { data: p, error, loading, slow } = useApi(paths.player(id));
  const [first, last] = splitName(p?.name);

  return (
    <Status loading={loading} slow={slow} error={error} rows={4}>
      {p && (
        <>
          <header className="nameplate">
            <span className="nameplate__rank" aria-hidden="true">{p.rank}</span>
            <p className="nameplate__first"><TourBadge tour={p.tour} /> <span>{first}</span> <Country code={p.country} /></p>
            <h1 aria-label={p.name}><FitText max={330}>{last}</FitText></h1>
            <p className="nameplate__facts">
              {[p.age && `${p.age} years old`, HAND[p.hand]?.length > 1 && HAND[p.hand], p.heightCm && `${p.heightCm} cm`, p.birthDate && `born ${formatDate(p.birthDate)}`].filter(Boolean).join(", ")}
            </p>
          </header>

          <dl className="numbers">
            <div><dt>Rank</dt><dd>{p.rank}</dd></div>
            <div><dt>Points</dt><dd>{formatNumber(p.points)}</dd></div>
            <div><dt>Won and lost</dt><dd>{p.wins}–{p.losses}</dd></div>
            <div><dt>Win rate</dt><dd>{p.winRate}%</dd></div>
            <div><dt>Titles</dt><dd>{p.titles}</dd></div>
            <div className="numbers__go"><Link to={`/h2h?p1=${p.id}`} className="btn btn--ball">Find a rival</Link></div>
          </dl>
          <p className="aside">Wins, losses and titles count 2025–26 matches against other top-200 players.</p>

          <div className="pair">
            <section className="block">
              <h2>How deep they go on each surface</h2>
              {p.bySurface.length ? <ul className="gauges">{p.bySurface.map((r) => <SurfaceCourt key={r.surface} record={r} />)}</ul> : <p className="empty">No matches yet.</p>}
            </section>
            <section className="block">
              <h2>Recent form</h2>
              {p.recentForm.length ? <Form results={p.recentForm} /> : <p className="empty">No matches yet.</p>}
            </section>
          </div>

          <PlayerMatches key={p.id} id={p.id} />
        </>
      )}
    </Status>
  );
}
