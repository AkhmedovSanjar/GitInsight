using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class CommitActivityConfiguration : IEntityTypeConfiguration<CommitActivity>
{
    public void Configure(EntityTypeBuilder<CommitActivity> builder)
    {
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Sha).HasMaxLength(64);
        builder.Property(x => x.AuthorLogin).HasMaxLength(200);
        builder.HasIndex(x => new { x.RepositoryId, x.Sha }).IsUnique();
        builder.HasIndex(x => new { x.RepositoryId, x.CommittedAt });
        builder.HasIndex(x => new { x.TenantId, x.CommittedAt });
    }
}
