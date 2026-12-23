import { useEffect, useRef, useState } from "react";
import { Segmented } from "../components/ui";
import { surname } from "../lib/format";
import { paths } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { difficulty } from "./rally";
import { applause, groan } from "./sound";

const BEST = "best-rank";

/** The game: win a rally against each of the real top ten, from No. 10 up to No. 1. */
export default function Climb({ stage, listen, onClose }) {
  const [tour, setTour] = useState("ATP");
  const { data } = useApi(paths.topTen(tour));
  const [rank, setRank] = useState(10);
  const [phase, setPhase] = useState("ready"); // ready, rally, call, won, lost, champion
  const [count, setCount] = useState(0);
  const [call, setCall] = useState(null);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST)) || null);
  const main = useRef(null);

  const them = data?.items.find((p) => p.rank === rank);
  const name = them ? surname(them.name) : `No. ${rank}`;
  const { returns } = difficulty(rank);

  function start(next) {
    setRank(next);
    setCount(0);
    setCall(null);
    setPhase("rally");
    stage.challenge(next);
  }

  useEffect(() => {
    listen.current = (what, info) => {
      if (what === "hit" && info.side === "near") setCount(info.count);
      if (what === "hawk") { setCall(info.mm); setPhase("call"); }
      if (what === "miss") { setPhase("lost"); groan(); }
      if (what === "won") {
        applause(rank === 1 ? 2 : 1);
        if (!best || rank < best) { setBest(rank); localStorage.setItem(BEST, rank); }
        setPhase(rank === 1 ? "champion" : "won");
      }
    };
    return () => { listen.current = null; };
  }, [listen, rank, best]);

  // straight on to the next opponent, unless you stop
  useEffect(() => {
    if (phase !== "won") return;
    const t = setTimeout(() => start(rank - 1), 2300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, rank]);

  useEffect(() => {
    const keys = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") { e.preventDefault(); stage.nudge(-0.9); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stage.nudge(0.9); }
    };
    document.addEventListener("keydown", keys);
    document.documentElement.classList.add("is-playing");
    return () => { document.removeEventListener("keydown", keys); document.documentElement.classList.remove("is-playing"); stage.demo(); };
  }, [stage, onClose]);

  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [phase]);

  return (
    <div className="climb" role="dialog" aria-label="Climb the top ten">
      <ol className="climb__ladder" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((r) => (
          <li key={r} className={r === rank && phase !== "ready" ? "is-now" : r > rank || phase === "champion" ? "is-done" : ""}>
            <b>{r}</b> <span>{surname(data?.items.find((p) => p.rank === r)?.name || "")}</span>
          </li>
        ))}
      </ol>
      <button className="btn climb__close" onClick={onClose}>Put the racket down</button>

      {phase === "rally" && (
        <p className="climb__now">
          <strong>{name}</strong>
          <span className="climb__dots" aria-hidden="true">{Array.from({ length: returns }, (_, i) => <i key={i} className={i < count ? "is-in" : ""} />)}</span>
          <span className="sr-only">{count} of {returns} returns</span>
        </p>
      )}

      {phase === "call" && (
        <div className="climb__call" role="status">
          <b>In</b>
          <span>by {call} mm</span>
        </div>
      )}

      {["ready", "won", "lost", "champion"].includes(phase) && (
        <div className={`climb__card climb__card--${phase}`} role="status">
          {phase === "ready" && (
            <>
              <h2>Climb the top ten</h2>
              <p>Slide your racket across to meet the ball, with a mouse, a finger or the arrow keys. Catch it off-centre to send it wide. Win one rally to take each player's place.</p>
              <Segmented label="Tour" value={tour} options={[{ value: "ATP", label: "Men's top ten" }, { value: "WTA", label: "Women's top ten" }]} onChange={setTour} />
              <button ref={main} className="btn btn--ball" onClick={() => start(10)}>Play No. 10{them ? `, ${name}` : ""}</button>
              {best && <p className="climb__best">Your best so far: No. {best}</p>}
            </>
          )}
          {phase === "won" && (
            <>
              <h2>You're No. {rank}</h2>
              <p>{name} is out. Next: {surname(data?.items.find((p) => p.rank === rank - 1)?.name || `No. ${rank - 1}`)}.</p>
            </>
          )}
          {phase === "lost" && (
            <>
              <h2>{name} takes it</h2>
              <p>{rank === 10 ? `You needed ${returns} returns and got ${count}.` : `You climbed to No. ${rank + 1}.`}</p>
              <button ref={main} className="btn btn--ball" onClick={() => start(rank)}>Play {name} again</button>
            </>
          )}
          {phase === "champion" && (
            <>
              <h2>World No. 1</h2>
              <p>You beat all ten. {name} would like a rematch.</p>
              <button ref={main} className="btn btn--ball" onClick={() => start(10)}>Defend your title</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
