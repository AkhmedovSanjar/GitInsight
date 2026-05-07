using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class CycleConfiguration : IEntityTypeConfiguration<Cycle>
{
    public void Configure(EntityTypeBuilder<Cycle> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.TenantId);
        builder.HasIndex(x => new { x.TenantId, x.CycleKey }).IsUnique();
        builder.HasIndex(x => new { x.TenantId, x.FeatureStartUtc });
        builder.Property(x => x.Name).HasMaxLength(160).IsRequired();
        builder.Property(x => x.CycleKey).HasMaxLength(80).IsRequired();
        builder.Property(x => x.FeatureStartUtc).HasColumnType("timestamp without time zone");
        builder.Property(x => x.FeatureEndUtc).HasColumnType("timestamp without time zone");
        builder.Property(x => x.CooldownEndUtc).HasColumnType("timestamp without time zone");
    }
}
