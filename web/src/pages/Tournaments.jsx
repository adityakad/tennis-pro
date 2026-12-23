import { useState } from "react";
import { Link } from "react-router-dom";
import { paths } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { formatDate, LEVEL_LABELS, SURFACES } from "../lib/format";
import { Country, FitText, Segmented, Status, TourBadge } from "../components/ui";

const BIG = ["G", "M", "PM", "F"];

export default function Tournaments() {
  const [tour, setTour] = useState("");
  const [surface, setSurface] = useState("");
  const [bigOnly, setBigOnly] = useState(true);
  const { data, error, loading, slow } = useApi(paths.tournaments({ tour, surface }));
  const list = (data || []).filter((t) => !bigOnly || BIG.includes(t.level));

  return (
    <>
      <header className="page-head">
        <h1><FitText max={190}>Tournaments</FitText></h1>
        <p>{list.length ? `${list.length} courts from the air, each with its champion.` : "Courts from the air, each with its champion."}</p>
      </header>

      <div className="toolbar">
        <Segmented label="Tour" value={tour} options={[{ value: "", label: "Both" }, "ATP", "WTA"]} onChange={setTour} />
        <Segmented label="Surface" value={surface} options={[{ value: "", label: "All" }, ...SURFACES]} onChange={setSurface} />
        <Segmented label="Size" value={bigOnly} options={[{ value: true, label: "Slams, 1000s and Finals" }, { value: false, label: "Everything" }]} onChange={setBigOnly} />
      </div>

      <Status loading={loading} slow={slow} error={error} rows={6}>
        <ul className="aerial">
          {list.map((t, i) => (
            <li key={`${t.tour}-${t.name}-${t.date}`} className={t.level === "G" ? "aerial__slam" : ""} style={{ "--i": Math.min(i, 14) }}>
              <Link to={`/matches?tournament=${encodeURIComponent(t.name)}&tour=${t.tour}`} className={`venue venue--${t.surface.toLowerCase()}`}>
                <svg className="venue__lines" viewBox="0 0 240 120" preserveAspectRatio="none" aria-hidden="true"><path d="M8 8h224v104H8zM8 21h224M8 99h224M56 21v78M184 21v78M56 60h128M120 2v116" /></svg>
                <i className="venue__ball" aria-hidden="true" />
                <span className="venue__top"><TourBadge tour={t.tour} /> <span>{formatDate(t.date, { month: "short", year: "numeric" })}</span></span>
                <strong className="venue__name">{t.name}</strong>
                <span className="venue__level">{LEVEL_LABELS[t.level] || "Tour"}</span>
                <span className="venue__winner">{t.champion ? <><b>{t.champion.name}</b> <Country code={t.champion.country} /></> : "Champion outside the top 200"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {list.length === 0 && <p className="empty">No tournaments for these filters.</p>}
      </Status>
    </>
  );
}
