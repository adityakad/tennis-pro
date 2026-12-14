import { useEffect, useState } from "react";
import { getPlayers } from "../services/api";
import "../App.css";

const Leaderboard = () => {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPlayers = async () => {
      const data = await getPlayers();
      setPlayers(data);
      setLoading(false);
    };
    fetchPlayers();
  }, []);

  return (
    <div className="leaderboard-container">
      <h2>🏆 Tennis Leaderboard</h2>
      {loading ? <p>Loading...</p> : (
        <div className="leaderboard-grid">
          {players.map((player) => (
            <div className="leaderboard-card" key={player.id}>
              <h3>#{player.rank} {player.name}</h3>
              <p>⭐ Points: {player.points}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Leaderboard;
