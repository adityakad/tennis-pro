using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TennisPro.Api.Models;

namespace TennisPro.Api.Data;

/// <summary>Information about the loaded dataset, from Data/Seed/meta.json.</summary>
public record DatasetInfo(
    Dictionary<string, DateOnly?> RankingDates,
    string Source,
    string SourceUrl,
    string License,
    int Players,
    int Matches);

/// <summary>Creates the database and fills it from the JSON files built by data/build_seed.py.</summary>
public static class SeedLoader
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static string SeedDirectory => Path.Combine(AppContext.BaseDirectory, "Data", "Seed");

    public static DatasetInfo ReadInfo() =>
        JsonSerializer.Deserialize<DatasetInfo>(File.ReadAllText(Path.Combine(SeedDirectory, "meta.json")), Json)
        ?? throw new InvalidOperationException("Data/Seed/meta.json is empty.");

    public static async Task InitializeAsync(TennisDbContext db, ILogger logger, CancellationToken ct = default)
    {
        await db.Database.EnsureCreatedAsync(ct);
        if (await db.Players.AnyAsync(ct))
        {
            return;
        }

        var players = Read<List<Player>>("players.json");
        var matches = Read<List<Match>>("matches.json");
        foreach (var m in matches)
        {
            m.RoundOrder = Match.OrderOf(m.Round);
        }

        db.ChangeTracker.AutoDetectChangesEnabled = false;
        db.Players.AddRange(players);
        db.Matches.AddRange(matches);
        await db.SaveChangesAsync(ct);
        db.ChangeTracker.AutoDetectChangesEnabled = true;
        db.ChangeTracker.Clear();

        logger.LogInformation("Seeded {Players} players and {Matches} matches", players.Count, matches.Count);
    }

    private static T Read<T>(string file) =>
        JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(SeedDirectory, file)), Json)
        ?? throw new InvalidOperationException($"Data/Seed/{file} is empty.");
}
