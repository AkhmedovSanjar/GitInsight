using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class SubDashboardConfiguration : IEntityTypeConfiguration<SubDashboard>
{
    public void Configure(EntityTypeBuilder<SubDashboard> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.TenantId);
        builder.HasIndex(x => new { x.TenantId, x.SortOrder });
        builder.Property(x => x.Name).HasMaxLength(160);
        builder.Property(x => x.IsSystemDefault).HasDefaultValue(false);
    }
}
