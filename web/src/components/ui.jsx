import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ROUND_LABELS, formatDate } from "../lib/format";
import { parseScore } from "../lib/score";

export function Surface({ surface }) {
  return <span className={`surface surface--${(surface || "").toLowerCase()}`}>{surface}</span>;
}

export function TourBadge({ tour }) {
  return <span className={`tour tour--${(tour || "").toLowerCase()}`}>{tour}</span>;
}

export function Country({ code }) {
  return code ? <span className="country">{code}</span> : null;
}

/** Words set as wide as the space they're in, by stretching the letters before growing them. */
export function FitText({ children, max = 260, className = "" }) {
  const box = useRef(null);
  const words = useRef(null);
  useLayoutEffect(() => {
    const fit = () => {
      const el = words.current;
      const room = box.current?.clientWidth;
      if (!room) return;
      const widthAt = (stretch) => { el.style.fontSize = "100px"; el.style.fontStretch = `${stretch}%`; return el.offsetWidth; };
      const narrow = widthAt(70);
      const wide = widthAt(150);
      const size = Math.min(max, Math.max((100 * room) / wide, Math.min((100 * room) / narrow, window.innerWidth < 640 ? 92 : 190)));
      const share = ((100 * room) / size - narrow) / (wide - narrow);
      el.style.fontSize = `${size}px`;
      el.style.fontStretch = `${Math.max(70, Math.min(150, 70 + share * 80)) - 1}%`;
      const over = el.offsetWidth / room;
      if (over > 1) el.style.fontSize = `${size / over}px`;
    };
    fit();
    document.fonts.ready.then(fit);
    const watch = new ResizeObserver(fit);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [children, max]);
  return <span ref={box} className={`fit ${className}`}><span ref={words}>{children}</span></span>;
}

/** Shows loading, slow-start and error states, else renders children. */
export function Status({ loading, slow, error, children, rows = 3 }) {
  if (error) {
    return (
      <div className="notice" role="alert">
        <strong>{error.title || "Something went wrong"}</strong>
        <p>{error.message}</p>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="waiting" aria-busy="true">
        {slow && (
          <div className="notice">
            <strong>This one needs the live server</strong>
            <p>It runs on a free plan and sleeps when nobody's around, so the first visit takes up to a minute.</p>
          </div>
        )}
        {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" style={{ "--i": i }} />)}
      </div>
    );
  }
  return children;
}

function Sets({ sets, winner }) {
  return sets.map((s, i) => {
    const [mine, theirs] = winner ? [s.won, s.lost] : [s.lost, s.won];
    return (
      <span key={i} className={`set ${mine > theirs ? "set--won" : ""}`}>
        {mine}
        {s.tieBreak !== null && mine < theirs && <sup>{s.tieBreak}</sup>}
      </span>
    );
  });
}

/** A match as the scoreboard showed it. With `perspective`, it says whether that player won. */
export function MatchBoard({ match, perspective, ...rest }) {
  const { sets, note } = parseScore(match.score);
  const won = perspective ? match.winner.id === perspective : null;
  const row = (player, winner) => (
    <div className={`score__row ${winner ? "score__row--won" : ""}`}>
      <Link to={`/players/${player.id}`} className="score__name">{player.name}</Link>
      <span className="score__sets" aria-hidden="true"><Sets sets={sets} winner={winner} /></span>
    </div>
  );
  return (
    <li className="score" {...rest}>
      <div className="score__head">
        <strong>{match.tournament}</strong>
        <span>{ROUND_LABELS[match.round] || match.round}</span>
        {perspective && <span className={`verdict verdict--${won ? "won" : "lost"}`}>{won ? "Won" : "Lost"}</span>}
      </div>
      {row(match.winner, true)}
      {row(match.loser, false)}
      <p className="score__foot">
        <Surface surface={match.surface} />
        <span>{formatDate(match.date)}</span>
        {match.minutes && <span>{Math.floor(match.minutes / 60)}h {String(match.minutes % 60).padStart(2, "0")}m</span>}
        {note && <span>{note}</span>}
        <span className="sr-only">{match.winner.name} beat {match.loser.name}, {match.score}</span>
      </p>
    </li>
  );
}

export function Pager({ page, totalPages, onPage }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {totalPages}</span>
      <button className="btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button>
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
