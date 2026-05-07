using System.Text;
using GitInsight.Api.Background;
using GitInsight.Infrastructure.Security;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/webhooks/github")]
public sealed class WebhooksController(IConfiguration configuration, IWebhookEventQueue queue, ILogger<WebhooksController> logger) : ControllerBase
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

        if (!Guid.TryParse(Request.Headers["X-Tenant-Id"].FirstOrDefault(), out var tenantId))
        {
            return BadRequest("Missing X-Tenant-Id header.");
        }

        var eventName = Request.Headers["X-GitHub-Event"].FirstOrDefault() ?? "unknown";
        var delivery = Request.Headers["X-GitHub-Delivery"].FirstOrDefault() ?? Guid.NewGuid().ToString("n");

        await queue.EnqueueAsync(new GitHubWebhookEnvelope(tenantId, eventName, delivery, payload, DateTimeOffset.UtcNow), cancellationToken);

        return Accepted(new { Status = "Webhook accepted", Event = eventName, Delivery = delivery });
    }
}

