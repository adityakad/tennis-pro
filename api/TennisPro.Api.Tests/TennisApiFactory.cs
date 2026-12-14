using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace TennisPro.Api.Tests;

/// <summary>Runs the real API against its own throwaway SQLite file, seeded from the real dataset.</summary>
public class TennisApiFactory : WebApplicationFactory<Program>
{
    public const string ApiKey = "test-key";

    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"tennis-tests-{Guid.NewGuid():N}.db");

    protected virtual string? AdminKey => ApiKey;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Tennis"] = $"Data Source={_dbPath};Pooling=False",
                ["Admin:ApiKey"] = AdminKey
            }));
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        try { File.Delete(_dbPath); } catch (IOException) { }
    }
}

/// <summary>Same API, but with no admin key configured.</summary>
public class ReadOnlyTennisApiFactory : TennisApiFactory
{
    protected override string? AdminKey => "";
}
