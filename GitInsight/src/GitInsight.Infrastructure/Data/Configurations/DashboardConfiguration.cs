using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class DashboardConfiguration : IEntityTypeConfiguration<Dashboard>
{
    public void Configure(EntityTypeBuilder<Dashboard> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.TenantId);
        builder.HasIndex(x => new { x.TenantId, x.SubDashboardId });
        builder.Property(x => x.DashboardType).HasMaxLength(100).HasDefaultValue("Overview");
        builder.Property(x => x.ChartType).HasMaxLength(50).HasDefaultValue("Bar");
        builder.Property(x => x.IssueType).HasMaxLength(100).HasDefaultValue("All");
        builder.Property(x => x.LabelFilterMode).HasMaxLength(50).HasDefaultValue("AllIssues");
        builder.Property(x => x.LabelIds).HasDefaultValue(Array.Empty<string>());
        builder.Property(x => x.RepositoryIds).HasDefaultValue(Array.Empty<string>());
        builder.Property(x => x.ProjectIds).HasDefaultValue(Array.Empty<string>());
        builder.Property(x => x.IssueMetricKey).HasMaxLength(50).HasDefaultValue("BugTotal");
        builder.Property(x => x.IssueMetricDisplayMode).HasMaxLength(50).HasDefaultValue("DailyChart");
        builder.HasOne(x => x.SubDashboard)
            .WithMany(x => x.Dashboards)
            .HasForeignKey(x => x.SubDashboardId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
