using System.Net;
using System.Net.Http.Json;
using TennisPro.Api.Contracts;

namespace TennisPro.Api.Tests;

public class ReadEndpointTests(TennisApiFactory factory) : IClassFixture<TennisApiFactory>
{
    private const string Sinner = "atp-206173";
    private const string Alcaraz = "atp-207989";

    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Health_is_healthy()
    {
        var res = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("Healthy", await res.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Meta_reports_the_seeded_dataset()
    {
        var meta = await _client.GetFromJsonAsync<MetaDto>("/api/meta");
        Assert.NotNull(meta);
        Assert.Equal(400, meta.Players);
        Assert.True(meta.Matches > 1000);
        Assert.Equal("CC BY-NC-SA 4.0", meta.License);
        Assert.NotNull(meta.RankingDates["atp"]);
    }

    [Fact]
    public async Task Players_are_paged_and_ordered_by_rank()
    {
        var page = await _client.GetFromJsonAsync<PagedResult<PlayerSummary>>("/api/players?tour=ATP&pageSize=10&page=2");
        Assert.NotNull(page);
        Assert.Equal(200, page.Total);
        Assert.Equal(10, page.Items.Count);
        Assert.Equal(20, page.TotalPages);
        Assert.Equal(Enumerable.Range(11, 10), page.Items.Select(p => p.Rank));
        Assert.All(page.Items, p => Assert.Equal("ATP", p.Tour));
    }

    [Fact]
    public async Task Players_can_be_searched_by_name()
    {
        var page = await _client.GetFromJsonAsync<PagedResult<PlayerSummary>>("/api/players?search=sinner");
        Assert.NotNull(page);
        var p = Assert.Single(page.Items);
        Assert.Equal(Sinner, p.Id);
    }

    [Theory]
    [InlineData("/api/players?tour=XYZ")]
    [InlineData("/api/players?pageSize=500")]
    [InlineData("/api/matches?page=0")]
    [InlineData("/api/head-to-head?player1=atp-206173&player2=atp-206173")]
    public async Task Bad_queries_return_400_problem_details(string url)
    {
        var res = await _client.GetAsync(url);
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal("application/problem+json", res.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("/api/players/atp-0")]
    [InlineData("/api/players/atp-0/matches")]
    [InlineData("/api/matches/999999")]
    [InlineData("/api/head-to-head?player1=atp-206173&player2=atp-0")]
    public async Task Unknown_ids_return_404(string url)
    {
        var res = await _client.GetAsync(url);
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task Player_detail_record_matches_their_match_list()
    {
        var player = await _client.GetFromJsonAsync<PlayerDetail>($"/api/players/{Sinner}");
        var matches = await _client.GetFromJsonAsync<PagedResult<MatchDto>>($"/api/players/{Sinner}/matches?pageSize=100");

        Assert.NotNull(player);
        Assert.NotNull(matches);
        Assert.Equal("Jannik Sinner", player.Name);
        Assert.Equal(player.Wins + player.Losses, matches.Total);
        Assert.Equal(player.Wins, player.BySurface.Sum(s => s.Wins));
        Assert.Equal(Math.Min(10, matches.Total), player.RecentForm.Count);
        Assert.All(matches.Items, m => Assert.True(m.Winner.Id == Sinner || m.Loser.Id == Sinner));
    }

    [Fact]
    public async Task Matches_filter_by_surface_and_come_newest_first()
    {
        var page = await _client.GetFromJsonAsync<PagedResult<MatchDto>>("/api/matches?surface=Grass&pageSize=50");
        Assert.NotNull(page);
        Assert.NotEmpty(page.Items);
        Assert.All(page.Items, m => Assert.Equal("Grass", m.Surface));
        var dates = page.Items.Select(m => m.Date).ToList();
        Assert.Equal(dates.OrderByDescending(d => d), dates);
    }

    [Fact]
    public async Task Head_to_head_counts_add_up()
    {
        var h2h = await _client.GetFromJsonAsync<HeadToHeadDto>($"/api/head-to-head?player1={Sinner}&player2={Alcaraz}");
        Assert.NotNull(h2h);
        Assert.Equal(h2h.Matches.Count, h2h.Player1Wins + h2h.Player2Wins);
        Assert.Equal(h2h.Player1Wins, h2h.Player1BySurface.Sum(s => s.Wins));
        Assert.All(h2h.Matches, m =>
            Assert.Equal(new[] { Sinner, Alcaraz }.Order(), new[] { m.Winner.Id, m.Loser.Id }.Order()));
    }

    [Fact]
    public async Task Tournaments_list_champions_from_finals()
    {
        var events = await _client.GetFromJsonAsync<List<TournamentDto>>("/api/tournaments?tour=ATP");
        Assert.NotNull(events);
        var withChampion = events.Where(e => e.Champion is not null).ToList();
        Assert.NotEmpty(withChampion);
        Assert.All(events, e => Assert.Equal("ATP", e.Tour));
    }

    [Fact]
    public async Task Swagger_and_openapi_are_served()
    {
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/openapi/v1.json")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/swagger/index.html")).StatusCode);
    }
}
