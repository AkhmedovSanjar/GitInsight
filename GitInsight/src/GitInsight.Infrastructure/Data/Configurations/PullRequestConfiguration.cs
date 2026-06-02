using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class PullRequestConfiguration : IEntityTypeConfiguration<PullRequest>
{
    public void Configure(EntityTypeBuilder<PullRequest> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.RepositoryId, x.GitHubId }).IsUnique();
        builder.HasIndex(x => x.TenantId);
        builder.Property(x => x.Title).HasMaxLength(1024);
        builder.Property(x => x.AuthorLogin).HasMaxLength(255);
        builder.Property(x => x.HeadSha).HasMaxLength(64);
        builder.Property(x => x.HeadRef).HasMaxLength(255);
        builder.Property(x => x.BaseRef).HasMaxLength(255);

        builder.HasMany(x => x.CheckRuns)
            .WithOne(x => x.PullRequest!)
            .HasForeignKey(x => x.PullRequestId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
