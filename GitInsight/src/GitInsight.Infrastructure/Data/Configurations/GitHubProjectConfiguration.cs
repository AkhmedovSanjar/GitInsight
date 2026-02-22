using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class GitHubProjectConfiguration : IEntityTypeConfiguration<GitHubProject>
{
    public void Configure(EntityTypeBuilder<GitHubProject> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.GitHubNodeId);
    }
}
