using Microsoft.Extensions.Configuration;

namespace GitInsight.Infrastructure.GitHub;

public sealed class GitHubOAuthService(IConfiguration configuration)
{
    // Hosts the OAuth callback may legitimately point at. Add to this list
    // when introducing a new deploy environment; reject anything else so
    // a config flip can't silently exfiltrate OAuth codes (BUG 1.12).
    private static readonly string[] AllowedCallbackHosts = new[]
    {
        "localhost",
        "127.0.0.1"
    };

    public string GetAuthorizationUrl(string state)
    {
        var clientId = configuration["GitHub:OAuth:ClientId"] ?? string.Empty;
        var callback = configuration["GitHub:OAuth:CallbackUrl"] ?? string.Empty;
        ValidateCallback(callback);

        var encodedCallback = Uri.EscapeDataString(callback);
        var encodedState = Uri.EscapeDataString(state);
        return $"https://github.com/login/oauth/authorize?client_id={clientId}&redirect_uri={encodedCallback}&state={encodedState}&scope=repo%20read:user";
    }

    private static void ValidateCallback(string callback)
    {
        if (string.IsNullOrWhiteSpace(callback))
        {
            throw new InvalidOperationException("GitHub:OAuth:CallbackUrl is not configured.");
        }

        if (!Uri.TryCreate(callback, UriKind.Absolute, out var uri))
        {
            throw new InvalidOperationException($"GitHub:OAuth:CallbackUrl '{callback}' is not a valid absolute URL.");
        }

        if (uri.Scheme != Uri.UriSchemeHttps && uri.Host != "localhost" && uri.Host != "127.0.0.1")
        {
            throw new InvalidOperationException($"GitHub:OAuth:CallbackUrl must use https outside localhost (got: {callback}).");
        }

        if (!AllowedCallbackHosts.Contains(uri.Host, StringComparer.OrdinalIgnoreCase)
            && !uri.Host.EndsWith(".gitinsight.dev", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                $"GitHub:OAuth:CallbackUrl host '{uri.Host}' is not in the allow-list. " +
                $"Add it to GitHubOAuthService.AllowedCallbackHosts before deploying.");
        }
    }
}
