using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;
using TennisPro.Api.Contracts;
using TennisPro.Api.Data;
using TennisPro.Api.Models;

namespace TennisPro.Api.Controllers;

[ApiController]
[Route("api")]
[OutputCache(PolicyName = "tennis")]
public class InsightsController(TennisDbContext db, DatasetInfo dataset, TimeProvider clock) : ControllerBase
{
    /// <summary>About the dataset: ranking dates, counts and source licence.</summary>
    [HttpGet("meta")]
    public async Task<MetaDto> Meta(CancellationToken ct)
    {
        var players = await db.Players.CountAsync(ct);
        var matches = await db.Matches.CountAsync(ct);
        DateOnly? first = matches == 0 ? null : await db.Matches.MinAsync(m => m.Date, ct);
        DateOnly? last = matches == 0 ? null : await db.Matches.MaxAsync(m => m.Date, ct);
        return new MetaDto(dataset.RankingDates, players, matches, first, last,
            dataset.Source, dataset.SourceUrl, dataset.License);
    }

    /// <summary>Tournaments in the dataset, newest first, with their champions.</summary>
    /// <param name="tour">ATP or WTA.</param>
    /// <param name="surface">Hard, Clay, Grass or Carpet.</param>
    [HttpGet("tournaments")]
    public async Task<IReadOnlyList<TournamentDto>> Tournaments(string? tour, string? surface, CancellationToken ct)
    {
        var q = db.Matches.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(tour)) q = q.Where(m => m.Tour == tour.ToUpper());
        if (!string.IsNullOrWhiteSpace(surface)) q = q.Where(m => m.Surface == surface);

        var events = await q
            .GroupBy(m => new { m.Tour, m.Tournament, m.Date })
            .Select(g => new
            {
                g.Key.Tour, g.Key.Tournament, g.Key.Date,
                Level = g.Max(m => m.TournamentLevel),
                Surface = g.Max(m => m.Surface),
                Count = g.Count()
            })
            .OrderByDescending(e => e.Date)
            .ToListAsync(ct);

        var finals = await q.Where(m => m.Round == "F").Include(m => m.Winner)
            .Select(m => new { m.Tour, m.Tournament, m.Date, m.WinnerId, Name = m.Winner!.FirstName + " " + m.Winner.LastName, m.Winner.Country })
            .ToListAsync(ct);

        return events.Select(e =>
        {
            var f = finals.FirstOrDefault(x => x.Tour == e.Tour && x.Tournament == e.Tournament && x.Date == e.Date);
            return new TournamentDto(e.Tournament, e.Tour, e.Level ?? "A", e.Surface ?? "", e.Date, e.Count,
                f is null ? null : new PlayerRef(f.WinnerId, f.Name, f.Country));
        }).ToList();
    }

    /// <summary>Head-to-head record between two players on the same tour.</summary>
    /// <param name="player1">First player's id, e.g. atp-206173.</param>
    /// <param name="player2">Second player's id.</param>
    [HttpGet("head-to-head")]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<HeadToHeadDto>> HeadToHead(string player1, string player2, CancellationToken ct)
    {
        if (player1 == player2)
        {
            ModelState.AddModelError(nameof(player2), "Pick two different players.");
            return ValidationProblem(ModelState);
        }

        var players = await db.Players.AsNoTracking().Where(p => p.Id == player1 || p.Id == player2).ToListAsync(ct);
        var p1 = players.FirstOrDefault(p => p.Id == player1);
        var p2 = players.FirstOrDefault(p => p.Id == player2);
        if (p1 is null || p2 is null) return NotFound();

        var matches = await db.Matches.AsNoTracking().Include(m => m.Winner).Include(m => m.Loser)
            .Where(m => (m.WinnerId == player1 && m.LoserId == player2) || (m.WinnerId == player2 && m.LoserId == player1))
            .OrderByDescending(m => m.Date).ThenByDescending(m => m.RoundOrder)
            .ToListAsync(ct);

        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var bySurface = matches.GroupBy(m => m.Surface)
            .Select(g => new SurfaceRecord(g.Key, g.Count(m => m.WinnerId == player1), g.Count(m => m.WinnerId == player2)))
            .OrderByDescending(s => s.Wins + s.Losses)
            .ToList();

        return new HeadToHeadDto(
            PlayerSummary.From(p1, today), PlayerSummary.From(p2, today),
            matches.Count(m => m.WinnerId == player1), matches.Count(m => m.WinnerId == player2),
            bySurface, matches.Select(MatchDto.From).ToList());
    }
}
