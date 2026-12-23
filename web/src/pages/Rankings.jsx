import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { formatNumber, splitName } from "../lib/format";
import { Country, FitText, Pager, Segmented, Status } from "../components/ui";

export default function Rankings() {
  const [params, setParams] = useSearchParams();
  const tour = params.get("tour") || "ATP";
  const page = Number(params.get("page") || 1);
  const search = params.get("q") || "";
  const [input, setInput] = useState(search);

  // debounce the search box into the URL
  useEffect(() => {
    const t = setTimeout(() => {
      if (input !== search) update({ q: input, page: 1 });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input]);

  function update(next) {
    const merged = { tour, page, q: search, ...next };
    const clean = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== "" && v !== 1 && v !== "1"));
    if (clean.tour === "ATP") delete clean.tour;
    setParams(clean);
  }

  const { data, error, loading, slow } = useApi(paths.rankings({ tour, page, search }));
  const most = useApi(paths.topTen(tour)).data?.items[0]?.points || 1;

  return (
    <>
      <header className="page-head">
        <h1><FitText max={190}>Rankings</FitText></h1>
        <p>The top 200 on each tour. The wider the name, the more points behind it.</p>
      </header>

      <div className="toolbar">
        <Segmented label="Tour" value={tour} options={[{ value: "ATP", label: "ATP men" }, { value: "WTA", label: "WTA women" }]} onChange={(t) => update({ tour: t, page: 1 })} />
        <input type="search" className="input" placeholder="Search players" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Search players" />
      </div>

      <Status loading={loading} slow={slow} error={error} rows={10}>
        {data && data.items.length === 0 ? (
          <p className="empty">No players match “{search}”.</p>
        ) : (
          <table className="ladder">
            <thead>
              <tr><th>Rank</th><th>Player</th><th className="hide-sm">Age</th><th>Points</th></tr>
            </thead>
            <tbody key={`${tour}${page}${search}`}>
              {data?.items.map((p, i) => {
                const [first, last] = splitName(p.name);
                return (
                  <tr key={p.id} className={p.rank <= 3 ? "ladder__top" : ""} style={{ "--i": i, "--share": p.points / most }}>
                    <td className="ladder__rank">{p.rank}</td>
                    <td>
                      <Link to={`/players/${p.id}`} className="ladder__name" style={{ "--wide": `${58 + Math.sqrt(p.points / most) * 72}%` }}>
                        <small>{first} <Country code={p.country} /></small>
                        <strong>{last}</strong>
                      </Link>
                    </td>
                    <td className="hide-sm">{p.age ?? "n/a"}</td>
                    <td className="ladder__points">{formatNumber(p.points)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <Pager page={page} totalPages={data?.totalPages} onPage={(p) => update({ page: p })} />
      </Status>
    </>
  );
}
