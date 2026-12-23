import { useEffect, useId, useRef, useState } from "react";
import { get } from "../lib/api";
import { paths } from "../lib/paths";
import { Avatar, Country } from "./ui";

/** Search-as-you-type combobox for picking a player. */
export default function PlayerPicker({ label, value, onChange, tour }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      get(paths.findPlayers({ search: query, tour }), { signal: ctrl.signal })
        .then((d) => { setResults(d.items); setActive(0); })
        .catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query, tour, open]);

  useEffect(() => {
    const close = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  function choose(p) {
    onChange(p);
    setQuery("");
    setOpen(false);
  }

  function onKey(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && results[active]) { e.preventDefault(); choose(results[active]); }
    else if (e.key === "Escape") setOpen(false);
  }

  return (
    <div className="picker" ref={boxRef}>
      <span className="picker__label">{label}</span>
      {value && !open ? (
        <button className="picker__chosen" onClick={() => setOpen(true)}>
          <Avatar name={value.name} tour={value.tour} size="sm" />
          <span>{value.name}</span>
          <Country code={value.country} />
          <span className="muted small">change</span>
        </button>
      ) : (
        <input
          className="input"
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={label}
          placeholder="Type a player's name…"
          value={query}
          autoFocus={open && !!value}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onKeyDown={onKey}
        />
      )}
      {open && results.length > 0 && (
        <ul id={listId} className="picker__list" role="listbox">
          {results.map((p, i) => (
            <li
              key={p.id}
              role="option"
              aria-selected={i === active}
              className={i === active ? "is-active" : ""}
              onPointerDown={(e) => { e.preventDefault(); choose(p); }}
              onMouseEnter={() => setActive(i)}
            >
              <Avatar name={p.name} tour={p.tour} size="sm" />
              <span>{p.name}</span>
              <Country code={p.country} />
              <span className="muted small">#{p.rank} {p.tour}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
