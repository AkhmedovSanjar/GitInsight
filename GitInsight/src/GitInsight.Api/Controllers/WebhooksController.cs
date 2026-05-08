using System.Text;
using System.Text.Json;
using GitInsight.Api.Background;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Security;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/webhooks/github")]
public sealed class WebhooksController(
    IConfiguration configuration,
    IWebhookEventQueue queue,
    IGitHubConnectionRepository connections,
    ILogger<WebhooksController> logger) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Receive(CancellationToken cancellationToken)
    {
        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var payload = await reader.ReadToEndAsync(cancellationToken);

        var secret = configuration["GitHub:WebhookSecret"] ?? string.Empty;
        if (string.IsNullOrWhiteSpace(secret))
        {
            logger.LogCritical("GitHub:WebhookSecret is not configured. Rejecting webhook delivery to avoid accepting forged events.");
            return StatusCode(StatusCodes.Status503ServiceUnavailable, "Webhook secret is not configured.");
        }

        var signature = Request.Headers["X-Hub-Signature-256"].FirstOrDefault() ?? string.Empty;

        if (!WebhookSignatureValidator.IsValid(payload, secret, signature))
        {
            return Unauthorized();
        }

        var ownerLogin = TryExtractOwnerLogin(payload);
        Guid? resolvedTenantId = null;
        if (!string.IsNullOrWhiteSpace(ownerLogin))
        {
            var matches = await connections.ListByGitHubLoginAsync(ownerLogin, cancellationToken);
            if (matches.Count == 1)
            {
                resolvedTenantId = matches[0].TenantId;
            }
            else if (matches.Count > 1)
            {
                logger.LogWarning("Webhook payload owner '{Owner}' matched {Count} connections; cannot disambiguate tenant.", ownerLogin, matches.Count);
            }
        }

        if (resolvedTenantId is null)
        {
            // Fall back to header for unattributed events (kept during the
            // bridge period; once all installs are tracked by login we drop this).
            if (!Guid.TryParse(Request.Headers["X-Tenant-Id"].FirstOrDefault(), out var headerTenant))
            {
                logger.LogWarning("Webhook delivery for owner '{Owner}' could not be attributed to a tenant.", ownerLogin ?? "<unknown>");
                return BadRequest("Cannot determine tenant for this webhook delivery.");
            }
            resolvedTenantId = headerTenant;
        }

        var eventName = Request.Headers["X-GitHub-Event"].FirstOrDefault() ?? "unknown";
        var delivery = Request.Headers["X-GitHub-Delivery"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(delivery))
        {
            return BadRequest("Missing X-GitHub-Delivery header.");
        }

        await queue.EnqueueAsync(new GitHubWebhookEnvelope(resolvedTenantId.Value, eventName, delivery, payload, DateTimeOffset.UtcNow), cancellationToken);

        return Accepted(new { Status = "Webhook accepted", Event = eventName, Delivery = delivery });
    }

    private static string? TryExtractOwnerLogin(string payload)
    {
        try
        {
            using var doc = JsonDocument.Parse(payload);
            if (doc.RootElement.TryGetProperty("repository", out var repo)
                && repo.TryGetProperty("owner", out var owner)
                && owner.TryGetProperty("login", out var login)
                && login.ValueKind == JsonValueKind.String)
            {
                return login.GetString();
            }

            if (doc.RootElement.TryGetProperty("organization", out var org)
                && org.TryGetProperty("login", out var orgLogin)
                && orgLogin.ValueKind == JsonValueKind.String)
            {
                return orgLogin.GetString();
            }

            if (doc.RootElement.TryGetProperty("sender", out var sender)
                && sender.TryGetProperty("login", out var senderLogin)
                && senderLogin.ValueKind == JsonValueKind.String)
            {
                return senderLogin.GetString();
            }
        }
        catch (JsonException)
        {
            // fall through; caller handles null
        }

        return null;
    }
}

