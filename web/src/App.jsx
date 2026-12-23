import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { API_DOCS_URL } from "./lib/api";
import { chooseCourt, useCourt } from "./lib/court";
import { CHOICES, WORLDS } from "./court/worlds";
import { strike, toggleSound, useSound } from "./court/sound";
import Home from "./pages/Home";
import Rankings from "./pages/Rankings";
import Player from "./pages/Player";
import Matches from "./pages/Matches";
import Tournaments from "./pages/Tournaments";
import HeadToHead from "./pages/HeadToHead";
import NotFound from "./pages/NotFound";
import ServerNote from "./components/ServerNote";

const LINKS = [
  ["/rankings", "Rankings"],
  ["/matches", "Matches"],
  ["/tournaments", "Tournaments"],
  ["/h2h", "Head-to-head"],
];

function CourtSwitch() {
  const { choice } = useCourt();
  return (
    <div className="courts" role="group" aria-label="Court surface">
      {CHOICES.map((name) => (
        <button
          key={name}
          className={`courts__one courts__one--${name}`}
          aria-pressed={choice === name}
          aria-label={`${WORLDS[name].name} court`}
          title={`${WORLDS[name].name} court`}
          onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); chooseCourt(name, { x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}
        />
      ))}
    </div>
  );
}

function SoundSwitch() {
  const on = useSound();
  return <button className="sound" aria-pressed={on} onClick={toggleSound}>Sound {on ? "on" : "off"}</button>;
}

/** On every page change a ball is served across the screen, wiping the new page in behind it. */
function Serve({ pathname }) {
  const first = useRef(pathname);
  const [serve, setServe] = useState(null);
  useEffect(() => {
    if (first.current === pathname) return;
    first.current = null;
    setServe(pathname + Date.now());
    strike();
    const t = setTimeout(() => setServe(null), 760);
    return () => clearTimeout(t);
  }, [pathname]);
  return serve && <div key={serve} className="serve" aria-hidden="true"><i /></div>;
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const home = pathname === "/";

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className={`topbar ${home ? "topbar--over" : ""}`}>
        <div className="topbar__inner">
          <NavLink to="/" className="brand"><i aria-hidden="true" />Tennis Pro</NavLink>
          <nav id="main-nav" className={`nav ${menuOpen ? "is-open" : ""}`} aria-label="Main">
            {LINKS.map(([to, label]) => <NavLink key={to} to={to} className="nav__link">{label}</NavLink>)}
            <SoundSwitch />
          </nav>
          <CourtSwitch />
          <button
            className="menu-btn"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span /><span />
          </button>
        </div>
      </header>

      <main id="main" className={home ? "main main--show" : "wrap main"}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/rankings" element={<Rankings />} />
          <Route path="/players/:id" element={<Player />} />
          <Route path="/matches" element={<Matches />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/h2h" element={<HeadToHead />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        {!home && <i className="roller" aria-hidden="true" />}
      </main>

      <Serve pathname={pathname} />
      <ServerNote />

      <footer className="footer">
        <div className="footer__inner">
          <p>
            Data: <a href="https://github.com/JeffSackmann" target="_blank" rel="noopener">Jeff Sackmann / Tennis Abstract</a>,
            {" "}<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>
          </p>
          <p>
            <a href={API_DOCS_URL} target="_blank" rel="noopener">API docs</a>
            <a href="https://github.com/adityakad/tennis-pro" target="_blank" rel="noopener">Source</a>
            <span>Built by <a href="https://adityakad.github.io" target="_blank" rel="noopener">Aditya Kadlimatti</a></span>
          </p>
          <Link to="/" className="footer__home">Back to the stadium</Link>
        </div>
      </footer>
    </>
  );
}
