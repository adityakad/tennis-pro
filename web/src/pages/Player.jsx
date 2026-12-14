import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { formatDate, formatNumber, HAND, SURFACES } from "../lib/format";
import { Avatar, Country, Form, MatchRow, Pager, Segmented, Status, Surface, TourBadge } from "../components/ui";

function SurfaceBars({ records }) {
  return (
    <ul className="bars">
      {records.map((r) => (
        <li key={r.surface}>
          <div className="bars__label">
            <Surface surface={r.surface} />
            <span className="muted small">{r.wins}–{r.losses}</span>
            <strong>{r.winRate}%</strong>
          </div>
          <div className="bars__track">
            <div className={`bars__fill bars__fill--${r.surface.toLowerCase()}`} style={{ width: `${r.winRate}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function PlayerMatches({ id }) {
  const [surface, setSurface] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, slow } = useApi(
    (signal) => api.playerMatches(id, { surface, page, pageSize: 15 }, { signal }),
    [id, surface, page]
  );

  return (
    <section className="card">
      <header className="card__head">
        <h2>Matches</h2>
        <Segmented
          label="Surface"
          value={surface}
          options={[{ value: "", label: "All" }, ...SURFACES]}
          onChange={(s) => { setSurface(s); setPage(1); }}
        />
      </header>
      <Status loading={loading} slow={slow} error={error} rows={6}>
        {data?.items.length === 0 ? (
          <p className="empty">No matches on this surface against other top-200 players.</p>
        ) : (
          <ul className="matches">
            {data?.items.map((m) => <MatchRow key={m.id} match={m} perspective={id} />)}
          </ul>
        )}
        <Pager page={page} totalPages={data?.totalPages} onPage={setPage} />
      </Status>
    </section>
  );
}

export default function Player() {
  const { id } = useParams();
  const { data: p, error, loading, slow } = useApi((signal) => api.player(id, { signal }), [id]);

  return (
    <Status loading={loading} slow={slow} error={error} rows={4}>
      {p && (
        <>
          <header className="profile">
            <Avatar name={p.name} tour={p.tour} size="lg" />
            <div>
              <p className="eyebrow"><TourBadge tour={p.tour} /> <Country code={p.country} /></p>
              <h1>{p.name}</h1>
              <p className="muted">
                {[p.age && `${p.age} years old`, HAND[p.hand], p.heightCm && `${p.heightCm} cm`, p.birthDate && `born ${formatDate(p.birthDate)}`]
                  .filter(Boolean).join(" · ")}
              </p>
            </div>
            <Link to={`/h2h?p1=${p.id}`} className="btn profile__cta">Compare →</Link>
          </header>

          <dl className="kpis">
            <div><dt>Rank</dt><dd>#{p.rank}</dd></div>
            <div><dt>Points</dt><dd>{formatNumber(p.points)}</dd></div>
            <div><dt>Record</dt><dd>{p.wins}–{p.losses}</dd></div>
            <div><dt>Win rate</dt><dd>{p.winRate}%</dd></div>
            <div><dt>Titles</dt><dd>{p.titles}</dd></div>
          </dl>
          <p className="muted small note">Record and titles count 2025–26 matches against other top-200 players.</p>

          <div className="grid grid--sidebar">
            <aside className="stack">
              <section className="card">
                <h2 className="card__title">By surface</h2>
                {p.bySurface.length ? <SurfaceBars records={p.bySurface} /> : <p className="empty">No matches yet.</p>}
              </section>
              <section className="card">
                <h2 className="card__title">Recent form</h2>
                {p.recentForm.length ? <Form results={p.recentForm} /> : <p className="empty">No matches yet.</p>}
                <p className="muted small">Newest on the left.</p>
              </section>
            </aside>
            <PlayerMatches id={p.id} />
          </div>
        </>
      )}
    </Status>
  );
}
