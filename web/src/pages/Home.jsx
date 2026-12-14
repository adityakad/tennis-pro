import "../App.css";

const Home = () => {
  return (
    <div className="home-container">
      {/* Hero Section */}
      <div className="hero">
        <h1 className="hero-title">🎾 Welcome to Tennis Pro</h1>
        <p className="hero-subtext">
          Track rankings, match results, and player stats in real-time.
        </p>
        <div className="cta-container">
          <a href="/leaderboard" className="cta-button">🏆 View Leaderboard</a>
          <a href="/matches" className="cta-button">🎾 View Matches</a>
        </div>
      </div>

      {/* Features Section */}
      <div className="features">
        <div className="feature-card">
          <h3>📊 Live Rankings</h3>
          <p>Get the latest ATP and WTA rankings updated dynamically.</p>
        </div>
        <div className="feature-card">
          <h3>🎾 Match Results</h3>
          <p>Stay updated with real-time scores and recent match history.</p>
        </div>
        <div className="feature-card">
          <h3>📝 Player Insights</h3>
          <p>Explore player statistics, achievements, and career records.</p>
        </div>
      </div>
    </div>
  );
};

export default Home;
