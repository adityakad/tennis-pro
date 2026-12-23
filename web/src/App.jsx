import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { API_DOCS_URL } from "./lib/api";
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

function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("theme");
    if (saved) return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === "dark" ? "light" : "dark"))];
}

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar__inner">
          <NavLink to="/" className="brand">
            <img src="/ball.svg" alt="" width="26" height="26" />
            Tennis<span>Pro</span>
          </NavLink>
          <button
            className="menu-btn"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <span /><span />
          </button>
          <nav id="main-nav" className={`nav ${menuOpen ? "is-open" : ""}`} aria-label="Main">
            {LINKS.map(([to, label]) => (
              <NavLink key={to} to={to} className="nav__link">{label}</NavLink>
            ))}
            <button className="theme-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
              {theme === "dark" ? "☀" : "☾"}
            </button>
          </nav>
        </div>
      </header>

      <main className="wrap main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/rankings" element={<Rankings />} />
          <Route path="/players/:id" element={<Player />} />
          <Route path="/matches" element={<Matches />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/h2h" element={<HeadToHead />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <ServerNote />

      <footer className="footer">
        <div className="wrap footer__inner">
          <p>
            Data: <a href="https://github.com/JeffSackmann" target="_blank" rel="noopener">Jeff Sackmann / Tennis Abstract</a>,
            {" "}<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>.
          </p>
          <p>
            <a href={API_DOCS_URL} target="_blank" rel="noopener">API docs</a> ·{" "}
            <a href="https://github.com/adityakad/tennis-pro" target="_blank" rel="noopener">Source</a> ·{" "}
            Built by <a href="https://adityakad.github.io" target="_blank" rel="noopener">Aditya Kadlimatti</a>
          </p>
        </div>
      </footer>
    </>
  );
}
