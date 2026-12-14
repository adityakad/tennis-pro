import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import PlayerPicker from "../components/PlayerPicker";
import { Avatar, Country, MatchRow, Status, Surface } from "../components/ui";

function usePlayer(id) {
  const [player, setPlayer] = useState(null);
  useEffect(() => {
    if (!id) { setPlayer(null); return; }
    if (player?.id === id) return;
    const ctrl = new AbortController();
    api.player(id, { signal: ctrl.signal }).then(setPlayer).catch(() => setPlayer(null));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return player;
}

function Result({ p1, p2 }) {
  const { data, error, loading, slow } = useApi((signal) => api.headToHead(p1, p2, { signal }), [p1, p2]);
  return (
    <Status loading={loading} slow={slow} error={error} rows={3}>
      {data && (
        <>
          <section className="h2h card">
            <Link to={`/players/${data.player1.id}`} className="h2h__side">
              <Avatar name={data.player1.name} tour={data.player1.tour} size="lg" />
              <strong>{data.player1.name}</strong>
              <span className="muted small">#{data.player1.rank} · <Country code={data.player1.country} /></span>
            </Link>
            <div className="h2h__score" aria-label={`${data.player1Wins} to ${data.player2Wins}`}>
              <span className={data.player1Wins > data.player2Wins ? "lead" : ""}>{data.player1Wins}</span>
              <span className="muted">–</span>
              <span className={data.player2Wins > data.player1Wins ? "lead" : ""}>{data.player2Wins}</span>
            </div>
            <Link to={`/players/${data.player2.id}`} className="h2h__side">
              <Avatar name={data.player2.name} tour={data.player2.tour} size="lg" />
              <strong>{data.player2.name}</strong>
              <span className="muted small">#{data.player2.rank} · <Country code={data.player2.country} /></span>
            </Link>
          </section>

          {data.matches.length === 0 ? (
            <p className="empty">These two haven't played each other in 2025–26.</p>
          ) : (
            <>
              <div className="surface-split">
                {data.player1BySurface.map((s) => (
                  <div key={s.surface} className="card">
                    <Surface surface={s.surface} />
                    <p className="surface-split__score">{s.wins}–{s.losses}</p>
                  </div>
                ))}
              </div>
              <ul className="matches card">
                {data.matches.map((m) => <MatchRow key={m.id} match={m} />)}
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
  const p1 = usePlayer(p1Id);
  const p2 = usePlayer(p2Id);

  const set = (key) => (player) => {
    const next = { p1: p1Id, p2: p2Id, [key]: player.id };
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)));
  };

  const tourMismatch = p1 && p2 && p1.tour !== p2.tour;

  return (
    <>
      <header className="page-head">
        <h1>Head-to-head</h1>
        <p className="muted">Pick two players on the same tour.</p>
      </header>

      <div className="pickers">
        <PlayerPicker label="Player 1" value={p1} onChange={set("p1")} tour={p2?.tour} />
        <span className="pickers__vs">vs</span>
        <PlayerPicker label="Player 2" value={p2} onChange={set("p2")} tour={p1?.tour} />
      </div>

      {tourMismatch && <p className="notice notice--error">Players are on different tours, so they can't have played each other.</p>}
      {p1Id && p2Id && p1Id === p2Id && <p className="notice notice--error">Pick two different players.</p>}
      {p1Id && p2Id && p1Id !== p2Id && !tourMismatch && <Result p1={p1Id} p2={p2Id} />}
      {(!p1Id || !p2Id) && (
        <div className="suggestions">
          <span className="muted small">Try:</span>
          <Link className="chip" to="/h2h?p1=atp-206173&p2=atp-207989">Sinner vs Alcaraz</Link>
          <Link className="chip" to="/h2h?p1=wta-214544&p2=wta-216347">Sabalenka vs Swiatek</Link>
          <Link className="chip" to="/h2h?p1=atp-100644&p2=atp-104925">Zverev vs Djokovic</Link>
        </div>
      )}
    </>
  );
}
