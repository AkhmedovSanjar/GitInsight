namespace GitInsight.Api.Middleware;

public sealed class TenantResolverMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, GitInsight.Domain.Interfaces.ITenantContext tenantContext)
    {
        var headerValue = context.Request.Headers["X-Tenant-Id"].FirstOrDefault();
        var claimValue = context.User.FindFirst("tenant_id")?.Value;
        var isPlatformAdmin = string.Equals(
            context.User.FindFirst("is_platform_admin")?.Value,
            "true",
            StringComparison.OrdinalIgnoreCase);

        // JWT claim is the source of truth for tenant. Only platform admins may
        // override via X-Tenant-Id (used by the Settings UI to switch tenants).
        // For unauthenticated requests (e.g. /api/webhooks/github), the header
        // is the only available signal — but the webhook controller derives
        // tenant from the validated payload now (see BUG 2.19 fix).
        var tenantRaw = context.User.Identity?.IsAuthenticated == true
            ? (isPlatformAdmin ? (headerValue ?? claimValue) : claimValue)
            : headerValue;

        if (Guid.TryParse(tenantRaw, out var tenantId))
        {
            tenantContext.SetTenant(tenantId);
        }
        else
        {
            tenantContext.SetTenant(Guid.Empty);
        }

        await next(context);
    }
}
