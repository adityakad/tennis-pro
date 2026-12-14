import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { formatDate, LEVEL_LABELS, SURFACES } from "../lib/format";
import { Country, Segmented, Status, Surface, TourBadge } from "../components/ui";

export default function Tournaments() {
  const [tour, setTour] = useState("");
  const [surface, setSurface] = useState("");
  const [bigOnly, setBigOnly] = useState(false);
  const { data, error, loading, slow } = useApi((signal) => api.tournaments({ tour, surface }, { signal }), [tour, surface]);

  const list = (data || []).filter((t) => !bigOnly || ["G", "M", "PM", "F"].includes(t.level));

  return (
    <>
      <header className="page-head">
        <h1>Tournaments</h1>
        <p className="muted">Events from 2025–26 with their champions.</p>
      </header>

      <div className="toolbar">
        <Segmented label="Tour" value={tour} options={[{ value: "", label: "Both" }, "ATP", "WTA"]} onChange={setTour} />
        <Segmented label="Surface" value={surface} options={[{ value: "", label: "All" }, ...SURFACES]} onChange={setSurface} />
        <label className="check">
          <input type="checkbox" checked={bigOnly} onChange={(e) => setBigOnly(e.target.checked)} />
          Slams, 1000s &amp; Finals only
        </label>
      </div>

      <Status loading={loading} slow={slow} error={error} rows={6}>
        <div className="grid grid--3">
          {list.map((t) => (
            <Link
              key={`${t.tour}-${t.name}-${t.date}`}
              to={`/matches?tournament=${encodeURIComponent(t.name)}&tour=${t.tour}`}
              className={`card card--link event ${t.level === "G" ? "event--slam" : ""}`}
            >
              <div className="champ__top">
                <TourBadge tour={t.tour} />
                <Surface surface={t.surface} />
              </div>
              <h3>{t.name}</h3>
              <p className="muted small">{LEVEL_LABELS[t.level] || "Tour"} · {formatDate(t.date)}</p>
              <p className="champ__winner">
                {t.champion ? <>🏆 {t.champion.name} <Country code={t.champion.country} /></> : <span className="muted">Champion outside top 200</span>}
              </p>
            </Link>
          ))}
        </div>
        {list.length === 0 && <p className="empty">No tournaments for these filters.</p>}
      </Status>
    </>
  );
}
