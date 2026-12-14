import { useEffect, useState } from "react";
import { getMatches } from "../services/api";
import "../App.css";

const Matches = () => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMatches = async () => {
      const data = await getMatches();
      setMatches(data);
      setLoading(false);
    };
    fetchMatches();
  }, []);

  return (
    <div className="matches-container">
      <h2>🎾 Recent Matches</h2>
      {loading ? <p>Loading...</p> : (
        <div className="matches-grid">
          {matches.map((match, index) => (
            <div className="match-card" key={index}>
              <h3>{match.player1} 🆚 {match.player2}</h3>
              <p>🏆 Winner: {match.winner}</p>
              <p>📊 Score: {match.score}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Matches;
