using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class MilestoneConfiguration : IEntityTypeConfiguration<Milestone>
{
    public void Configure(EntityTypeBuilder<Milestone> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.RepositoryId, x.GitHubId }).IsUnique();
        builder.HasIndex(x => x.TenantId);
    }
}
