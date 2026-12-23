import { useSearchParams } from "react-router-dom";
import { paths } from "../lib/paths";
import { useApi } from "../lib/useApi";
import { ROUND_LABELS, SURFACES } from "../lib/format";
import { FitText, MatchBoard, Pager, Segmented, Status } from "../components/ui";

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

  const { data, error, loading, slow } = useApi(paths.matches(q));

  return (
    <>
      <header className="page-head">
        <h1><FitText max={190}>{q.tournament || "Matches"}</FitText></h1>
        <p>
          {data && <strong>{data.total.toLocaleString("en-GB")} {data.total === 1 ? "match" : "matches"}. </strong>}
          {q.tournament ? "Everything between top-200 players at this event, newest first." : "Every result between top-200 players, newest first."}
          {q.tournament && <> <button className="link-btn" onClick={() => update({ tournament: "" })}>Show every tournament</button></>}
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
        {data?.items.length === 0 ? (
          <p className="empty">No matches for these filters.</p>
        ) : (
          <ul className="scores">{data?.items.map((m) => <MatchBoard key={m.id} match={m} />)}</ul>
        )}
        <Pager page={q.page} totalPages={data?.totalPages} onPage={(page) => update({ page })} />
      </Status>
    </>
  );
}
