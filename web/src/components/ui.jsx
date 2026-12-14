import { Link } from "react-router-dom";
import { ROUND_LABELS, formatDate, initials } from "../lib/format";

export function Surface({ surface }) {
  return <span className={`surface surface--${(surface || "").toLowerCase()}`}>{surface}</span>;
}

export function TourBadge({ tour }) {
  return <span className={`tour tour--${(tour || "").toLowerCase()}`}>{tour}</span>;
}

export function Country({ code }) {
  return code ? <span className="country" title={code}>{code}</span> : null;
}

export function Avatar({ name, tour, size = "md" }) {
  return (
    <span className={`avatar avatar--${size} avatar--${(tour || "").toLowerCase()}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Form({ results = [] }) {
  return (
    <span className="form" aria-label={`Last ${results.length}: ${results.join(" ")}`}>
      {results.map((r, i) => (
        <span key={i} className={`form__dot form__dot--${r === "W" ? "w" : "l"}`}>{r}</span>
      ))}
    </span>
  );
}

/** Shows loading, slow-start and error states, else renders children. */
export function Status({ loading, slow, error, children, rows = 3 }) {
  if (error) {
    return (
      <div className="notice notice--error" role="alert">
        <strong>{error.title || "Something went wrong"}</strong>
        <p>{error.message}</p>
      </div>
    );
  }
  if (loading) {
    return (
      <div aria-busy="true">
        {slow && (
          <div className="notice notice--info" role="status">
            <strong>Waking up the server…</strong>
            <p>The API runs on a free plan that sleeps when idle. The first request can take up to a minute.</p>
          </div>
        )}
        {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" />)}
      </div>
    );
  }
  return children;
}

export function MatchRow({ match, perspective }) {
  const won = perspective ? match.winner.id === perspective : null;
  const opponent = perspective ? (won ? match.loser : match.winner) : null;

  return (
    <li className="match">
      <div className="match__meta">
        <span className="match__date">{formatDate(match.date)}</span>
        <Surface surface={match.surface} />
      </div>
      <div className="match__event">
        <span className="match__tournament">{match.tournament}</span>
        <span className="match__round">{ROUND_LABELS[match.round] || match.round}</span>
      </div>
      {perspective ? (
        <div className="match__players">
          <span className={`result result--${won ? "w" : "l"}`}>{won ? "W" : "L"}</span>
          <span className="muted">vs</span>
          <Link to={`/players/${opponent.id}`}>{opponent.name}</Link>
        </div>
      ) : (
        <div className="match__players">
          <Link to={`/players/${match.winner.id}`} className="winner">{match.winner.name}</Link>
          <span className="muted">d.</span>
          <Link to={`/players/${match.loser.id}`}>{match.loser.name}</Link>
        </div>
      )}
      <span className="match__score">{match.score}</span>
    </li>
  );
}

export function Pager({ page, totalPages, onPage }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="btn btn--ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>← Prev</button>
      <span className="muted">Page {page} of {totalPages}</span>
      <button className="btn btn--ghost" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next →</button>
    </nav>
  );
}

export function Segmented({ value, options, onChange, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => {
        const v = typeof o === "string" ? o : o.value;
        const text = typeof o === "string" ? o : o.label;
        return (
          <button key={v} className={value === v ? "is-active" : ""} aria-pressed={value === v} onClick={() => onChange(v)}>
            {text}
          </button>
        );
      })}
    </div>
  );
}
