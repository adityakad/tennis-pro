using System.ComponentModel.DataAnnotations;
using TennisPro.Api.Models;

namespace TennisPro.Api.Contracts;

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize)
{
    public int TotalPages => PageSize == 0 ? 0 : (int)Math.Ceiling(Total / (double)PageSize);
}

public record PlayerSummary(
    string Id, string Tour, string Name, string Country, int Rank, int Points, int? Age, string Hand)
{
    public static PlayerSummary From(Player p, DateOnly today) =>
        new(p.Id, p.Tour, p.FullName, p.Country, p.Rank, p.Points, AgeOn(p.BirthDate, today), p.Hand);

    internal static int? AgeOn(DateOnly? birth, DateOnly today)
    {
        if (birth is null) return null;
        var age = today.Year - birth.Value.Year;
        if (birth.Value > today.AddYears(-age)) age--;
        return age;
    }
}

public record PlayerRef(string Id, string Name, string Country);

public record SurfaceRecord(string Surface, int Wins, int Losses)
{
    public double WinRate => Wins + Losses == 0 ? 0 : Math.Round(Wins * 100.0 / (Wins + Losses), 1);
}

public record PlayerDetail(
    string Id, string Tour, string Name, string FirstName, string LastName, string Country,
    int Rank, int Points, string Hand, DateOnly? BirthDate, int? Age, int? HeightCm,
    int Wins, int Losses, double WinRate, int Titles,
    IReadOnlyList<SurfaceRecord> BySurface,
    IReadOnlyList<string> RecentForm);

public record MatchDto(
    int Id, string Tour, string Tournament, string TournamentLevel, string Surface, DateOnly Date,
    string Round, int BestOf, string Score, int? Minutes,
    PlayerRef Winner, PlayerRef Loser, int? WinnerRank, int? LoserRank, int? WinnerAces, int? LoserAces)
{
    public static MatchDto From(Match m) => new(
        m.Id, m.Tour, m.Tournament, m.TournamentLevel, m.Surface, m.Date, m.Round, m.BestOf, m.Score, m.Minutes,
        new PlayerRef(m.WinnerId, m.Winner?.FullName ?? m.WinnerId, m.Winner?.Country ?? ""),
        new PlayerRef(m.LoserId, m.Loser?.FullName ?? m.LoserId, m.Loser?.Country ?? ""),
        m.WinnerRank, m.LoserRank, m.WinnerAces, m.LoserAces);
}

public record TournamentDto(
    string Name, string Tour, string Level, string Surface, DateOnly Date, int Matches, PlayerRef? Champion);

public record HeadToHeadDto(
    PlayerSummary Player1, PlayerSummary Player2, int Player1Wins, int Player2Wins,
    IReadOnlyList<SurfaceRecord> Player1BySurface, IReadOnlyList<MatchDto> Matches);

public record MetaDto(
    IReadOnlyDictionary<string, DateOnly?> RankingDates, int Players, int Matches,
    DateOnly? FirstMatch, DateOnly? LastMatch, string Source, string SourceUrl, string License);

/// <summary>Body for creating or replacing a match. Requires the X-Api-Key header.</summary>
public class MatchRequest : IValidatableObject
{
    [Required, StringLength(120, MinimumLength = 2)]
    public string Tournament { get; set; } = "";

    [Required]
    public string Surface { get; set; } = "";

    [Required]
    public DateOnly? Date { get; set; }

    [Required]
    public string Round { get; set; } = "";

    [Range(3, 5)]
    public int BestOf { get; set; } = 3;

    [Required, StringLength(60, MinimumLength = 3)]
    public string Score { get; set; } = "";

    [Range(1, 1000)]
    public int? Minutes { get; set; }

    [Required]
    public string WinnerId { get; set; } = "";

    [Required]
    public string LoserId { get; set; } = "";

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (!Match.Surfaces.Contains(Surface))
            yield return new ValidationResult($"Surface must be one of {string.Join(", ", Match.Surfaces)}.", [nameof(Surface)]);
        if (!Match.Rounds.Contains(Round))
            yield return new ValidationResult($"Round must be one of {string.Join(", ", Match.Rounds)}.", [nameof(Round)]);
        if (BestOf is not (3 or 5))
            yield return new ValidationResult("BestOf must be 3 or 5.", [nameof(BestOf)]);
        if (WinnerId == LoserId)
            yield return new ValidationResult("Winner and loser must be different players.", [nameof(WinnerId), nameof(LoserId)]);
    }
}
