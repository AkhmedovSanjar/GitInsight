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
        var computedState = string.IsNullOrWhiteSpace(state) ? Guid.NewGuid().ToString("n") : state;
        var url = oauthService.GetAuthorizationUrl(computedState);
        return Redirect(url);
    }

    [HttpGet("callback")]
    public IActionResult Callback([FromQuery] string code, [FromQuery] string? state = null)
        => Ok(new { Message = "OAuth callback received.", Code = code, State = state });
}

