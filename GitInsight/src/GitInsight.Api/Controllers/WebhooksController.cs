using System.Text;
using GitInsight.Infrastructure.Security;
using Microsoft.AspNetCore.Mvc;

namespace GitInsight.Api.Controllers;

[ApiController]
[Route("api/webhooks/github")]
public sealed class WebhooksController(IConfiguration configuration) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Receive(CancellationToken cancellationToken)
    {
        using var reader = new StreamReader(Request.Body, Encoding.UTF8);
        var payload = await reader.ReadToEndAsync(cancellationToken);

        var secret = configuration["GitHub:WebhookSecret"] ?? string.Empty;
        var signature = Request.Headers["X-Hub-Signature-256"].FirstOrDefault() ?? string.Empty;

        if (!WebhookSignatureValidator.IsValid(payload, secret, signature))
        {
            return Unauthorized();
        }

        return Accepted(new { Status = "Webhook accepted" });
    }
}
