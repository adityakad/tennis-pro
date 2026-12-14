using System.Net;
using System.Net.Http.Json;
using TennisPro.Api.Contracts;

namespace TennisPro.Api.Tests;

public class WriteEndpointTests(TennisApiFactory factory) : IClassFixture<TennisApiFactory>
{
    private const string Sinner = "atp-206173";
    private const string Alcaraz = "atp-207989";
    private const string Sabalenka = "wta-214544";

    private static object NewMatch(string winner = Sinner, string loser = Alcaraz, string surface = "Grass") => new
    {
        tournament = "Test Open",
        surface,
        date = "2026-07-01",
        round = "F",
        bestOf = 3,
        score = "6-4 6-4",
        minutes = 95,
        winnerId = winner,
        loserId = loser
    };

    private HttpClient Client(string? key = TennisApiFactory.ApiKey)
    {
        var c = factory.CreateClient();
        if (key is not null) c.DefaultRequestHeaders.Add("X-Api-Key", key);
        return c;
    }

    [Theory]
    [InlineData(null)]
    [InlineData("wrong-key")]
    public async Task Writes_without_a_valid_key_are_rejected(string? key)
    {
        var res = await Client(key).PostAsJsonAsync("/api/matches", NewMatch());
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Create_update_and_delete_a_match()
    {
        var client = Client();

        var created = await client.PostAsJsonAsync("/api/matches", NewMatch());
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var match = await created.Content.ReadFromJsonAsync<MatchDto>();
        Assert.NotNull(match);
        Assert.Equal("ATP", match.Tour);
        Assert.Equal("Jannik Sinner", match.Winner.Name);
        Assert.Equal(created.Headers.Location?.AbsolutePath, $"/api/matches/{match.Id}");

        // The new match appears straight away, so the output cache was evicted
        var latest = await client.GetFromJsonAsync<PagedResult<MatchDto>>("/api/matches?tournament=Test%20Open");
        Assert.Contains(latest!.Items, m => m.Id == match.Id);

        var updated = await client.PutAsJsonAsync($"/api/matches/{match.Id}", NewMatch(Alcaraz, Sinner, "Clay"));
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var after = await client.GetFromJsonAsync<MatchDto>($"/api/matches/{match.Id}");
        Assert.Equal(Alcaraz, after!.Winner.Id);
        Assert.Equal("Clay", after.Surface);

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/matches/{match.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/matches/{match.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/matches/{match.Id}")).StatusCode);
    }

    [Theory]
    [InlineData(Sinner, Sinner, "Grass", "WinnerId")]
    [InlineData(Sinner, Alcaraz, "Sand", "Surface")]
    [InlineData(Sinner, "atp-0", "Grass", "LoserId")]
    [InlineData(Sinner, Sabalenka, "Grass", "LoserId")]
    public async Task Invalid_matches_are_rejected_with_field_errors(string winner, string loser, string surface, string field)
    {
        var res = await Client().PostAsJsonAsync("/api/matches", NewMatch(winner, loser, surface));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);

        var problem = await res.Content.ReadFromJsonAsync<ValidationProblem>();
        Assert.Contains(field, problem!.Errors.Keys);
    }

    private record ValidationProblem(Dictionary<string, string[]> Errors);
}

public class ReadOnlyDeploymentTests(ReadOnlyTennisApiFactory factory) : IClassFixture<ReadOnlyTennisApiFactory>
{
    [Fact]
    public async Task Writes_are_disabled_when_no_key_is_configured()
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Api-Key", "anything");
        var res = await client.DeleteAsync("/api/matches/1");
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }
}
