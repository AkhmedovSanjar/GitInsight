using FluentAssertions;
using GitInsight.Domain.Entities;

namespace GitInsight.Domain.Tests;

public sealed class TenantTests
{
    [Fact]
    public void Tenant_Defaults_AreValid()
    {
        var tenant = new Tenant { Name = "Acme", Slug = "acme" };

        tenant.IsActive.Should().BeTrue();
        tenant.CreatedAt.Should().BeBefore(DateTimeOffset.UtcNow.AddSeconds(1));
    }
}
