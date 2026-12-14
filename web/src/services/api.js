export const getPlayers = async () => {
    try {
      const response = await fetch("http://localhost:5232/api/tennis/players");
      if (!response.ok) throw new Error("Failed to fetch players");
      return await response.json();
    } catch (error) {
      console.error("Error fetching players:", error);
      return [];
    }
  };
  
  export const getMatches = async () => {
    try {
      const response = await fetch("http://localhost:5232/api/tennis/matches");
      if (!response.ok) throw new Error("Failed to fetch matches");
      return await response.json();
    } catch (error) {
      console.error("Error fetching matches:", error);
      return [];
    }
  };
  
  