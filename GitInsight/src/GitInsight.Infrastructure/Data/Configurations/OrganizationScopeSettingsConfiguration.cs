using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class OrganizationScopeSettingsConfiguration : IEntityTypeConfiguration<OrganizationScopeSettings>
{
    public void Configure(EntityTypeBuilder<OrganizationScopeSettings> builder)
    {
        builder.ToTable("OrganizationScopeSettings");
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.TenantId).IsUnique();
        builder.Property(x => x.SelectedOrganizations).HasColumnType("text[]");
    }
}
