using GitInsight.Domain.Interfaces;

namespace GitInsight.Infrastructure.Caching;

public sealed class TenantCacheService(MemoryCacheService cache, ITenantContext tenantContext)
{
    private string Prefix(string key) => $"tenant:{tenantContext.TenantId}:{key}";

    public Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default)
        => cache.GetAsync<T>(Prefix(key), cancellationToken);

    public Task SetAsync<T>(string key, T value, TimeSpan ttl, CancellationToken cancellationToken = default)
        => cache.SetAsync(Prefix(key), value, ttl, cancellationToken);

    public Task RemoveAsync(string key, CancellationToken cancellationToken = default)
        => cache.RemoveAsync(Prefix(key), cancellationToken);
}
