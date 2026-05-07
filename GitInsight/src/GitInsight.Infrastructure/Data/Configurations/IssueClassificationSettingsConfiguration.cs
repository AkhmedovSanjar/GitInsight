using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class IssueClassificationSettingsConfiguration : IEntityTypeConfiguration<IssueClassificationSettings>
{
    public void Configure(EntityTypeBuilder<IssueClassificationSettings> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.TenantId).IsUnique();
        builder.Property(x => x.PriorityP0Label).HasMaxLength(32).IsRequired();
        builder.Property(x => x.PriorityP1Label).HasMaxLength(32).IsRequired();
        builder.Property(x => x.PriorityP2Label).HasMaxLength(32).IsRequired();
        builder.Property(x => x.BugLabels).HasColumnType("text[]");
        builder.Property(x => x.TaskLabels).HasColumnType("text[]");
        builder.Property(x => x.FeatureLabels).HasColumnType("text[]");
        builder.Property(x => x.BugFallbackKeywords).HasColumnType("text[]");
    }
}
