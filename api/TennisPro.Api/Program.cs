using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using TennisPro.Api.Data;

var builder = WebApplication.CreateBuilder(args);

// Render (and most hosts) pass the port in $PORT
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

builder.Services.AddDbContext<TennisDbContext>(o =>
    o.UseSqlite(builder.Configuration.GetConnectionString("Tennis") ?? "Data Source=tennis.db"));

builder.Services.AddSingleton(_ => SeedLoader.ReadInfo());
builder.Services.AddSingleton(TimeProvider.System);

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull);
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi(o =>
{
    o.AddDocumentTransformer((doc, _, _) =>
    {
        doc.Info.Title = "Tennis Pro API";
        doc.Info.Version = "v1";
        doc.Info.Description =
            "ATP and WTA rankings, match results and head-to-heads. " +
            "Read endpoints are public; writes need the X-Api-Key header. " +
            "Data: Jeff Sackmann / Tennis Abstract, CC BY-NC-SA 4.0.";
        return Task.CompletedTask;
    });
});

var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddOutputCache(o =>
    // Locking off: one cancelled request must not fail other identical requests waiting on it
    o.AddPolicy("tennis", p => p.Expire(TimeSpan.FromMinutes(5)).Tag("tennis").SetVaryByQuery("*").SetLocking(false)));

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 120, Window = TimeSpan.FromMinutes(1) }));
});

builder.Services.AddHealthChecks().AddDbContextCheck<TennisDbContext>();

builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TennisDbContext>();
    await SeedLoader.InitializeAsync(db, app.Logger);
}

app.UseForwardedHeaders();

// A client that disconnects mid-request isn't a server error: answer 499 and move on
app.Use(async (ctx, next) =>
{
    try
    {
        await next();
    }
    catch (OperationCanceledException) when (ctx.RequestAborted.IsCancellationRequested)
    {
        if (!ctx.Response.HasStarted) ctx.Response.StatusCode = 499;
    }
});

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();
app.UseRateLimiter();
app.UseOutputCache();

app.MapOpenApi();
app.UseSwaggerUI(o =>
{
    o.SwaggerEndpoint("/openapi/v1.json", "Tennis Pro API v1");
    o.RoutePrefix = "swagger";
    o.DocumentTitle = "Tennis Pro API";
});

app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
app.MapHealthChecks("/health");
app.MapControllers();

app.Run();

/// <summary>Exposed for WebApplicationFactory in the tests.</summary>
public partial class Program;
