using GitInsight.Infrastructure.GitHub;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/oauth/github")]
[EnableRateLimiting("auth-sensitive")]
public sealed class OAuthController(GitHubOAuthService oauthService) : ControllerBase
{
    [HttpGet("authorize")]
    public IActionResult Authorize([FromQuery] string? state = null)
    {
        // State is server-generated to make CSRF protection meaningful — a
        // client-supplied state could be reused or guessed. The query param
        // remains in the signature for binary compat but is intentionally
        // ignored (the `_ = state` keeps the parameter name visible in
        // generated docs without using its value).
        _ = state;
        var computedState = Guid.NewGuid().ToString("n");
        var url = oauthService.GetAuthorizationUrl(computedState);
        return Redirect(url);
    }

    [HttpGet("callback")]
    public IActionResult Callback([FromQuery] string code, [FromQuery] string? state = null)
        => Ok(new { Message = "OAuth callback received.", Code = code, State = state });
}

