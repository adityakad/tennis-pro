import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { formatDate, formatNumber, LEVEL_LABELS } from "../lib/format";
import { Avatar, Country, Status, Surface, TourBadge } from "../components/ui";

function TopTen({ tour }) {
  const { data, error, loading, slow } = useApi((signal) => api.players({ tour, pageSize: 10 }, { signal }), [tour]);
  return (
    <section className="card">
      <header className="card__head">
        <h2><TourBadge tour={tour} /> Top 10</h2>
        <Link to={`/rankings?tour=${tour}`} className="link">Full rankings →</Link>
      </header>
      <Status loading={loading} slow={slow} error={error} rows={10}>
        <ol className="toplist">
          {data?.items.map((p) => (
            <li key={p.id}>
              <Link to={`/players/${p.id}`} className="toplist__row">
                <span className="toplist__rank">{p.rank}</span>
                <Avatar name={p.name} tour={p.tour} size="sm" />
                <span className="toplist__name">{p.name}</span>
                <Country code={p.country} />
                <span className="toplist__pts">{formatNumber(p.points)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Status>
    </section>
  );
}

function LatestChampions() {
  const { data, error, loading, slow } = useApi((signal) => api.tournaments({}, { signal }), []);
  const big = (data || []).filter((t) => t.champion && ["G", "M", "PM", "F"].includes(t.level)).slice(0, 6);

  return (
    <section>
      <header className="section-head">
        <h2>Latest big titles</h2>
        <Link to="/tournaments" className="link">All tournaments →</Link>
      </header>
      <Status loading={loading} slow={slow} error={error} rows={2}>
        <div className="grid grid--3">
          {big.map((t) => (
            <Link key={`${t.tour}-${t.name}-${t.date}`} to={`/matches?tournament=${encodeURIComponent(t.name)}&tour=${t.tour}`} className="card card--link champ">
              <div className="champ__top">
                <TourBadge tour={t.tour} />
                <Surface surface={t.surface} />
              </div>
              <h3>{t.name}</h3>
              <p className="muted small">{LEVEL_LABELS[t.level] || "Tour"} · {formatDate(t.date, { month: "short", year: "numeric" })}</p>
              <p className="champ__winner">🏆 {t.champion.name} <Country code={t.champion.country} /></p>
            </Link>
          ))}
        </div>
      </Status>
    </section>
  );
}

export default function Home() {
  const meta = useApi((signal) => api.meta({ signal }), []);

  return (
    <>
      <section className="hero">
        <p className="eyebrow">ATP &amp; WTA · {meta.data ? `rankings as of ${formatDate(meta.data.rankingDates.atp)}` : "loading data…"}</p>
        <h1>Rankings, results and rivalries.</h1>
        <p className="hero__lead">
          Explore the top 200 players on each tour, every match they've played against each other since 2025,
          and head-to-head records by surface.
        </p>
        <div className="hero__actions">
          <Link to="/rankings" className="btn btn--primary">Browse rankings</Link>
          <Link to="/h2h?p1=atp-206173&p2=atp-207989" className="btn">Sinner vs Alcaraz →</Link>
        </div>
        {meta.data && (
          <dl className="stats">
            <div><dt>Players</dt><dd>{formatNumber(meta.data.players)}</dd></div>
            <div><dt>Matches</dt><dd>{formatNumber(meta.data.matches)}</dd></div>
            <div><dt>Since</dt><dd>{formatDate(meta.data.firstMatch, { month: "short", year: "numeric" })}</dd></div>
          </dl>
        )}
      </section>

      <div className="grid grid--2">
        <TopTen tour="ATP" />
        <TopTen tour="WTA" />
      </div>

      <LatestChampions />
    </>
  );
}
