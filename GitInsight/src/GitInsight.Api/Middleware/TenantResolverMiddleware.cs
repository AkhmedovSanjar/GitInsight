namespace GitInsight.Api.Middleware;

public sealed class TenantResolverMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, GitInsight.Domain.Interfaces.ITenantContext tenantContext)
    {
        var headerValue = context.Request.Headers["X-Tenant-Id"].FirstOrDefault();
        var claimValue = context.User.FindFirst("tenant_id")?.Value;
        var tenantRaw = headerValue ?? claimValue;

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
