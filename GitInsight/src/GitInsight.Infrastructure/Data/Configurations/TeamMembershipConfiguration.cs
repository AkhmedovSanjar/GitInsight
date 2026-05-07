using GitInsight.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GitInsight.Infrastructure.Data.Configurations;

public sealed class TeamMembershipConfiguration : IEntityTypeConfiguration<TeamMembership>
{
    public void Configure(EntityTypeBuilder<TeamMembership> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.TenantId, x.CycleId });
        builder.HasIndex(x => new { x.TenantId, x.CycleId, x.GitHubLogin }).IsUnique();
        builder.Property(x => x.GitHubLogin).HasMaxLength(120).IsRequired();

        builder.HasOne(x => x.Team)
            .WithMany(x => x.Memberships)
            .HasForeignKey(x => x.TeamId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Cycle)
            .WithMany(x => x.Memberships)
            .HasForeignKey(x => x.CycleId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
