using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.MultiTenancy;

namespace GitInsight.Api.Middleware;

public sealed class TenantResolverMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, ITenantContext tenantContext)
    {
        if (tenantContext is TenantContext mutableTenant)
        {
            var headerValue = context.Request.Headers["X-Tenant-Id"].FirstOrDefault();
            var claimValue = context.User.FindFirst("tenant_id")?.Value;
            var tenantRaw = headerValue ?? claimValue;

            if (Guid.TryParse(tenantRaw, out var tenantId))
            {
                mutableTenant.Set(tenantId, null);
            }
            else
            {
                mutableTenant.Set(Guid.Empty, null);
            }
        }

        await next(context);
    }
}
