using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class CheckRunConfiguration : IEntityTypeConfiguration<CheckRun>
{
    public void Configure(EntityTypeBuilder<CheckRun> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.PullRequestId, x.GitHubId }).IsUnique();
        builder.HasIndex(x => x.TenantId);
        // Conclusion is the high-cardinality predicate ("failing-only" filter) — pairing it
        // with PullRequestId keeps the index narrow and lets PG short-circuit per PR.
        builder.HasIndex(x => new { x.PullRequestId, x.Conclusion });
        builder.Property(x => x.Name).HasMaxLength(255);
        builder.Property(x => x.HeadSha).HasMaxLength(64);
        builder.Property(x => x.DetailsUrl).HasMaxLength(2048);
    }
}
