using Microsoft.Extensions.Configuration;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubOAuthService(IConfiguration configuration)
{
    public string GetAuthorizationUrl(string state)
    {
        var clientId = configuration["GitHub:OAuth:ClientId"] ?? string.Empty;
        var callback = configuration["GitHub:OAuth:CallbackUrl"] ?? string.Empty;
        var encodedCallback = Uri.EscapeDataString(callback);
        var encodedState = Uri.EscapeDataString(state);
        return $"https://github.com/login/oauth/authorize?client_id={clientId}&redirect_uri={encodedCallback}&state={encodedState}&scope=repo%20read:user";
    }
}
