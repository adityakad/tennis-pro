namespace TennisPro.Api.Models;

/// <summary>A ranked professional player.</summary>
public class Player
{
    /// <summary>Stable id, prefixed with the tour, e.g. "atp-206173".</summary>
    public required string Id { get; set; }

    /// <summary>"ATP" or "WTA".</summary>
    public required string Tour { get; set; }

    public required string FirstName { get; set; }
    public required string LastName { get; set; }

    /// <summary>IOC country code, e.g. "ITA".</summary>
    public string Country { get; set; } = "";

    /// <summary>R, L or U (unknown).</summary>
    public string Hand { get; set; } = "U";

    public DateOnly? BirthDate { get; set; }
    public int? HeightCm { get; set; }

    public int Rank { get; set; }
    public int Points { get; set; }

    public string FullName => $"{FirstName} {LastName}".Trim();
}
