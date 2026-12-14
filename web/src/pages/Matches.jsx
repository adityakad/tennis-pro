import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { ROUND_LABELS, SURFACES } from "../lib/format";
import { MatchRow, Pager, Segmented, Status } from "../components/ui";

export default function Matches() {
  const [params, setParams] = useSearchParams();
  const q = {
    tour: params.get("tour") || "",
    surface: params.get("surface") || "",
    round: params.get("round") || "",
    tournament: params.get("tournament") || "",
    page: Number(params.get("page") || 1),
  };

  function update(next) {
    const merged = { ...q, page: 1, ...next };
    setParams(Object.fromEntries(Object.entries(merged).filter(([k, v]) => v !== "" && !(k === "page" && v === 1))));
  }

  const { data, error, loading, slow } = useApi(
    (signal) => api.matches({ ...q, pageSize: 25 }, { signal }),
    [q.tour, q.surface, q.round, q.tournament, q.page]
  );

  return (
    <>
      <header className="page-head">
        <h1>{q.tournament || "Matches"}</h1>
        <p className="muted">
          {q.tournament ? "Every match between top-200 players at this event." : "Results between top-200 players, newest first."}
          {q.tournament && <> <button className="link-btn" onClick={() => update({ tournament: "" })}>Clear tournament ×</button></>}
        </p>
      </header>

      <div className="toolbar">
        <Segmented label="Tour" value={q.tour} options={[{ value: "", label: "Both" }, "ATP", "WTA"]} onChange={(tour) => update({ tour })} />
        <Segmented label="Surface" value={q.surface} options={[{ value: "", label: "All" }, ...SURFACES]} onChange={(surface) => update({ surface })} />
        <select className="input input--select" value={q.round} onChange={(e) => update({ round: e.target.value })} aria-label="Round">
          <option value="">All rounds</option>
          {Object.entries(ROUND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      <Status loading={loading} slow={slow} error={error} rows={10}>
        {data && (
          <p className="muted small">{data.total.toLocaleString("en-GB")} matches</p>
        )}
        {data?.items.length === 0 ? (
          <p className="empty">No matches for these filters.</p>
        ) : (
          <ul className="matches card">
            {data?.items.map((m) => <MatchRow key={m.id} match={m} />)}
          </ul>
        )}
        <Pager page={q.page} totalPages={data?.totalPages} onPage={(page) => update({ page })} />
      </Status>
    </>
  );
}
