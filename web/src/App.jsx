import { BrowserRouter as Router, Routes, Route, NavLink } from "react-router-dom";
import Home from "./pages/Home";
import Leaderboard from "./pages/Leaderboard";
import Matches from "./pages/Matches";
import { useState } from "react";
import "./App.css";

function App() {
  const [darkMode, setDarkMode] = useState(false);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    document.body.classList.toggle("dark-mode");
  };

  return (
    <Router>
      <div className={`container ${darkMode ? "dark" : ""}`}>
        {/* NAVBAR */}
        <nav className="navbar">
          <h1 className="logo">🎾 Tennis Pro</h1>
          <ul className="nav-links">
            <li><NavLink to="/" className="nav-item">🏠 Home</NavLink></li>
            <li><NavLink to="/leaderboard" className="nav-item">🏆 Leaderboard</NavLink></li>
            <li><NavLink to="/matches" className="nav-item">🎾 Matches</NavLink></li>
          </ul>
          <button className="toggle-dark-mode" onClick={toggleDarkMode}>
            {darkMode ? "🌞 Light Mode" : "🌙 Dark Mode"}
          </button>
        </nav>

        {/* PAGES */}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/matches" element={<Matches />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
