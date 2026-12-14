using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;
using TennisPro.Api.Contracts;
using TennisPro.Api.Data;
using TennisPro.Api.Models;

namespace TennisPro.Api.Controllers;

[ApiController]
[Route("api/players")]
[OutputCache(PolicyName = "tennis")]
public class PlayersController(TennisDbContext db, TimeProvider clock) : ControllerBase
{
    /// <summary>List ranked players, best ranked first.</summary>
    /// <param name="tour">ATP or WTA. Omit for both.</param>
    /// <param name="search">Part of a name, case-insensitive.</param>
    /// <param name="country">IOC country code, e.g. ESP.</param>
    /// <param name="page">Page number, from 1.</param>
    /// <param name="pageSize">Items per page, 1–100.</param>
    [HttpGet]
    public async Task<ActionResult<PagedResult<PlayerSummary>>> List(
        string? tour, string? search, string? country, int page = 1, int pageSize = 25, CancellationToken ct = default)
    {
        if (tour is not null && !Match.Tours.Contains(tour.ToUpperInvariant()))
            return ValidationProblem(ErrorFor(nameof(tour), "tour must be ATP or WTA."));
        if (page < 1 || pageSize is < 1 or > 100)
            return ValidationProblem(ErrorFor(nameof(pageSize), "page must be ≥ 1 and pageSize between 1 and 100."));

        var q = db.Players.AsNoTracking();
        if (tour is not null) q = q.Where(p => p.Tour == tour.ToUpper());
        if (!string.IsNullOrWhiteSpace(country)) q = q.Where(p => p.Country == country.ToUpper());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = $"%{search.Trim()}%";
            q = q.Where(p => EF.Functions.Like(p.FirstName + " " + p.LastName, s));
        }

        var total = await q.CountAsync(ct);
        var players = await q.OrderBy(p => p.Rank).ThenBy(p => p.Tour)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);

        var today = Today();
        return new PagedResult<PlayerSummary>(players.Select(p => PlayerSummary.From(p, today)).ToList(), total, page, pageSize);
    }

    /// <summary>One player with season record, record by surface, titles and recent form.</summary>
    [HttpGet("{id}")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PlayerDetail>> Get(string id, CancellationToken ct)
    {
        var p = await db.Players.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (p is null) return NotFound();

        var results = await db.Matches.AsNoTracking()
            .Where(m => m.WinnerId == id || m.LoserId == id)
            .OrderByDescending(m => m.Date).ThenByDescending(m => m.RoundOrder)
            .Select(m => new { m.Surface, Won = m.WinnerId == id, m.Round })
            .ToListAsync(ct);

        var wins = results.Count(r => r.Won);
        var losses = results.Count - wins;
        var bySurface = Match.Surfaces
            .Select(s => new SurfaceRecord(s, results.Count(r => r.Surface == s && r.Won), results.Count(r => r.Surface == s && !r.Won)))
            .Where(r => r.Wins + r.Losses > 0)
            .ToList();

        return new PlayerDetail(
            p.Id, p.Tour, p.FullName, p.FirstName, p.LastName, p.Country, p.Rank, p.Points, p.Hand,
            p.BirthDate, PlayerSummary.AgeOn(p.BirthDate, Today()), p.HeightCm,
            wins, losses, results.Count == 0 ? 0 : Math.Round(wins * 100.0 / results.Count, 1),
            results.Count(r => r.Won && r.Round == "F"),
            bySurface,
            results.Take(10).Select(r => r.Won ? "W" : "L").ToList());
    }

    /// <summary>Matches a player has played, newest first.</summary>
    [HttpGet("{id}/matches")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PagedResult<MatchDto>>> Matches(
        string id, string? surface, int page = 1, int pageSize = 20, CancellationToken ct = default)
    {
        if (!await db.Players.AnyAsync(p => p.Id == id, ct)) return NotFound();
        if (page < 1 || pageSize is < 1 or > 100)
            return ValidationProblem(ErrorFor(nameof(pageSize), "page must be ≥ 1 and pageSize between 1 and 100."));

        var q = db.Matches.AsNoTracking().Include(m => m.Winner).Include(m => m.Loser)
            .Where(m => m.WinnerId == id || m.LoserId == id);
        if (!string.IsNullOrWhiteSpace(surface)) q = q.Where(m => m.Surface == surface);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(m => m.Date).ThenByDescending(m => m.RoundOrder)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new PagedResult<MatchDto>(items.Select(MatchDto.From).ToList(), total, page, pageSize);
    }

    private DateOnly Today() => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);

    private static ValidationProblemDetails ErrorFor(string field, string message) =>
        new(new Dictionary<string, string[]> { [field] = [message] });
}
