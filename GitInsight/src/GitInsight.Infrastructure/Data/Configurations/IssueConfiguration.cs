using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class IssueConfiguration : IEntityTypeConfiguration<Issue>
{
    public void Configure(EntityTypeBuilder<Issue> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.RepositoryId, x.GitHubId }).IsUnique();
        builder.HasIndex(x => x.TenantId);
        builder.Property(x => x.AssigneeLogins).HasColumnType("jsonb");
        builder.Property(x => x.GitHubIssueType).HasColumnType("text");
        builder.HasMany(x => x.Labels).WithMany(x => x.Issues).UsingEntity("issue_labels");
    }
}
