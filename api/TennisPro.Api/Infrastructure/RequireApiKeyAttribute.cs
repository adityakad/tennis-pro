using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace TennisPro.Api.Infrastructure;

/// <summary>
/// Protects write endpoints. The request must send the X-Api-Key header matching Admin:ApiKey.
/// When no key is configured, writes are disabled entirely.
/// </summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class)]
public sealed class RequireApiKeyAttribute : Attribute, IAuthorizationFilter
{
    public const string HeaderName = "X-Api-Key";

    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var config = context.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
        var expected = config["Admin:ApiKey"];

        if (string.IsNullOrWhiteSpace(expected))
        {
            context.Result = Problem(StatusCodes.Status403Forbidden, "Writes are disabled", "This deployment has no admin API key configured.");
            return;
        }

        var provided = context.HttpContext.Request.Headers[HeaderName].ToString();
        var match = provided.Length > 0 &&
                    CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(provided), Encoding.UTF8.GetBytes(expected));
        if (!match)
        {
            context.Result = Problem(StatusCodes.Status401Unauthorized, "Missing or invalid API key", $"Send a valid {HeaderName} header.");
        }
    }

    private static ObjectResult Problem(int status, string title, string detail) =>
        new(new ProblemDetails { Status = status, Title = title, Detail = detail }) { StatusCode = status };
}
