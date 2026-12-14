using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;
using TennisPro.Api.Contracts;
using TennisPro.Api.Data;
using TennisPro.Api.Infrastructure;
using TennisPro.Api.Models;

namespace TennisPro.Api.Controllers;

[ApiController]
[Route("api/matches")]
public class MatchesController(TennisDbContext db, IOutputCacheStore cache) : ControllerBase
{
    /// <summary>Search matches, newest first.</summary>
    /// <param name="tour">ATP or WTA.</param>
    /// <param name="surface">Hard, Clay, Grass or Carpet.</param>
    /// <param name="tournament">Exact tournament name, e.g. "Wimbledon".</param>
    /// <param name="round">F, SF, QF, R16, R32, R64, R128 or RR.</param>
    /// <param name="from">Earliest tournament date (yyyy-mm-dd).</param>
    /// <param name="to">Latest tournament date (yyyy-mm-dd).</param>
    /// <param name="page">Page number, from 1.</param>
    /// <param name="pageSize">Items per page, 1–100.</param>
    [HttpGet]
    [OutputCache(PolicyName = "tennis")]
    public async Task<ActionResult<PagedResult<MatchDto>>> List(
        string? tour, string? surface, string? tournament, string? round, DateOnly? from, DateOnly? to,
        int page = 1, int pageSize = 20, CancellationToken ct = default)
    {
        if (page < 1 || pageSize is < 1 or > 100)
        {
            ModelState.AddModelError(nameof(pageSize), "page must be ≥ 1 and pageSize between 1 and 100.");
            return ValidationProblem(ModelState);
        }

        var q = db.Matches.AsNoTracking().Include(m => m.Winner).Include(m => m.Loser).AsQueryable();
        if (!string.IsNullOrWhiteSpace(tour)) q = q.Where(m => m.Tour == tour.ToUpper());
        if (!string.IsNullOrWhiteSpace(surface)) q = q.Where(m => m.Surface == surface);
        if (!string.IsNullOrWhiteSpace(tournament)) q = q.Where(m => m.Tournament == tournament);
        if (!string.IsNullOrWhiteSpace(round)) q = q.Where(m => m.Round == round.ToUpper());
        if (from is not null) q = q.Where(m => m.Date >= from);
        if (to is not null) q = q.Where(m => m.Date <= to);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(m => m.Date).ThenByDescending(m => m.RoundOrder).ThenByDescending(m => m.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new PagedResult<MatchDto>(items.Select(MatchDto.From).ToList(), total, page, pageSize);
    }

    /// <summary>One match.</summary>
    [HttpGet("{id:int}")]
    [OutputCache(PolicyName = "tennis")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MatchDto>> Get(int id, CancellationToken ct)
    {
        var m = await db.Matches.AsNoTracking().Include(x => x.Winner).Include(x => x.Loser)
            .FirstOrDefaultAsync(x => x.Id == id, ct);
        return m is null ? NotFound() : MatchDto.From(m);
    }

    /// <summary>Record a match. Requires the X-Api-Key header.</summary>
    [HttpPost]
    [RequireApiKey]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<MatchDto>> Create(MatchRequest req, CancellationToken ct)
    {
        var match = new Match
        {
            Tour = "", Tournament = "", Surface = "", Round = "", Score = "", WinnerId = "", LoserId = ""
        };
        var error = await Apply(req, match, ct);
        if (error is not null) return error;

        db.Matches.Add(match);
        await db.SaveChangesAsync(ct);
        await cache.EvictByTagAsync("tennis", ct);
        return CreatedAtAction(nameof(Get), new { id = match.Id }, MatchDto.From(match));
    }

    /// <summary>Replace a match. Requires the X-Api-Key header.</summary>
    [HttpPut("{id:int}")]
    [RequireApiKey]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MatchDto>> Update(int id, MatchRequest req, CancellationToken ct)
    {
        var match = await db.Matches.FirstOrDefaultAsync(m => m.Id == id, ct);
        if (match is null) return NotFound();

        var error = await Apply(req, match, ct);
        if (error is not null) return error;

        await db.SaveChangesAsync(ct);
        await cache.EvictByTagAsync("tennis", ct);
        return MatchDto.From(match);
    }

    /// <summary>Delete a match. Requires the X-Api-Key header.</summary>
    [HttpDelete("{id:int}")]
    [RequireApiKey]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var deleted = await db.Matches.Where(m => m.Id == id).ExecuteDeleteAsync(ct);
        if (deleted == 0) return NotFound();
        await cache.EvictByTagAsync("tennis", ct);
        return NoContent();
    }

    private async Task<ActionResult?> Apply(MatchRequest req, Match match, CancellationToken ct)
    {
        var players = await db.Players.Where(p => p.Id == req.WinnerId || p.Id == req.LoserId).ToListAsync(ct);
        var winner = players.FirstOrDefault(p => p.Id == req.WinnerId);
        var loser = players.FirstOrDefault(p => p.Id == req.LoserId);

        if (winner is null) ModelState.AddModelError(nameof(req.WinnerId), "Unknown player.");
        if (loser is null) ModelState.AddModelError(nameof(req.LoserId), "Unknown player.");
        if (winner is not null && loser is not null && winner.Tour != loser.Tour)
            ModelState.AddModelError(nameof(req.LoserId), "Both players must be on the same tour.");
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        match.Tour = winner!.Tour;
        match.Tournament = req.Tournament.Trim();
        match.TournamentLevel = "A";
        match.Surface = req.Surface;
        match.Date = req.Date!.Value;
        match.Round = req.Round;
        match.RoundOrder = Match.OrderOf(req.Round);
        match.BestOf = req.BestOf;
        match.Score = req.Score.Trim();
        match.Minutes = req.Minutes;
        match.WinnerId = winner.Id;
        match.Winner = winner;
        match.LoserId = loser!.Id;
        match.Loser = loser;
        match.WinnerRank = winner.Rank;
        match.LoserRank = loser.Rank;
        return null;
    }
}
