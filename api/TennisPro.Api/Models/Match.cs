namespace TennisPro.Api.Models;

/// <summary>A completed match between two players on the same tour.</summary>
public class Match
{
    public int Id { get; set; }

    public required string Tour { get; set; }
    public required string Tournament { get; set; }

    /// <summary>Sackmann level code: G = Grand Slam, M = Masters 1000, F = Tour Finals, A = other tour, etc.</summary>
    public string TournamentLevel { get; set; } = "A";

    /// <summary>Hard, Clay, Grass or Carpet.</summary>
    public required string Surface { get; set; }

    /// <summary>Tournament start date.</summary>
    public DateOnly Date { get; set; }

    /// <summary>F, SF, QF, R16, R32, R64, R128 or RR.</summary>
    public required string Round { get; set; }

    /// <summary>Numeric order of the round within a tournament; higher is later.</summary>
    public int RoundOrder { get; set; }

    public int BestOf { get; set; } = 3;
    public required string Score { get; set; }
    public int? Minutes { get; set; }

    public required string WinnerId { get; set; }
    public Player? Winner { get; set; }
    public required string LoserId { get; set; }
    public Player? Loser { get; set; }

    public int? WinnerRank { get; set; }
    public int? LoserRank { get; set; }
    public int? WinnerAces { get; set; }
    public int? LoserAces { get; set; }

    public static int OrderOf(string round) => round switch
    {
        "F" => 8,
        "SF" => 7,
        "QF" => 6,
        "R16" => 5,
        "R32" => 4,
        "R64" => 3,
        "R128" => 2,
        "RR" => 1,
        _ => 0
    };

    public static readonly string[] Rounds = ["F", "SF", "QF", "R16", "R32", "R64", "R128", "RR"];
    public static readonly string[] Surfaces = ["Hard", "Clay", "Grass", "Carpet"];
    public static readonly string[] Tours = ["ATP", "WTA"];
}
