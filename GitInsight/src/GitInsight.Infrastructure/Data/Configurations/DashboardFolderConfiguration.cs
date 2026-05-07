using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class DashboardFolderConfiguration : IEntityTypeConfiguration<DashboardFolder>
{
    public void Configure(EntityTypeBuilder<DashboardFolder> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.TenantId);
        builder.HasOne(x => x.ParentFolder)
            .WithMany(x => x.Children)
            .HasForeignKey(x => x.ParentFolderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.OwnsOne(x => x.FilterRule, owned =>
        {
            owned.Property(x => x.FieldName).HasColumnName("filter_field");
            owned.Property(x => x.Operator).HasColumnName("filter_operator");
            owned.Property(x => x.Value).HasColumnName("filter_value");
        });
    }
}
