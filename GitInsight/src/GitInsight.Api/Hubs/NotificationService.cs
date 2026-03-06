using Microsoft.AspNetCore.SignalR;

namespace GitInsight.Api.Hubs;

public interface INotificationService
{
    Task SendToTenantAsync(Guid tenantId, string eventType, object payload, CancellationToken ct = default);
}

public sealed class NotificationService(IHubContext<NotificationHub> hub) : INotificationService
{
    public async Task SendToTenantAsync(Guid tenantId, string eventType, object payload, CancellationToken ct = default)
    {
        await hub.Clients.Group($"tenant-{tenantId}")
            .SendAsync("Notification", new { eventType, payload, timestamp = DateTimeOffset.UtcNow }, ct);
    }
}
