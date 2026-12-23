import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { paths } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { formatNumber } from "../lib/format";
import { Avatar, Country, Pager, Segmented, Status } from "../components/ui";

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

  return (
    <>
      <header className="page-head">
        <h1>Rankings</h1>
        <p className="muted">Singles rankings, top 200 per tour.</p>
      </header>

      <div className="toolbar">
        <Segmented label="Tour" value={tour} options={["ATP", "WTA"]} onChange={(t) => update({ tour: t, page: 1 })} />
        <input
          type="search"
          className="input"
          placeholder="Search players…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Search players"
        />
      </div>

      <Status loading={loading} slow={slow} error={error} rows={8}>
        {data && data.items.length === 0 ? (
          <p className="empty">No players match “{search}”.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="num">Rank</th>
                  <th>Player</th>
                  <th className="hide-sm">Country</th>
                  <th className="num hide-sm">Age</th>
                  <th className="num">Points</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((p) => (
                  <tr key={p.id}>
                    <td className="num rank">{p.rank}</td>
                    <td>
                      <Link to={`/players/${p.id}`} className="player-cell">
                        <Avatar name={p.name} tour={p.tour} size="sm" />
                        <span className="player-cell__name">
                          {p.name}
                          <span className="only-sm"><Country code={p.country} /></span>
                        </span>
                      </Link>
                    </td>
                    <td className="hide-sm"><Country code={p.country} /></td>
                    <td className="num hide-sm">{p.age ?? "—"}</td>
                    <td className="num strong">{formatNumber(p.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} totalPages={data?.totalPages} onPage={(p) => update({ page: p })} />
      </Status>
    </>
  );
}
