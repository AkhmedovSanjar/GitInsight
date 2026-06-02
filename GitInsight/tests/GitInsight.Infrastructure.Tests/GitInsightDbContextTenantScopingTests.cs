using FluentAssertions;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using GitInsight.Infrastructure.Data.Context;
using GitInsight.Infrastructure.MultiTenancy;
using Microsoft.EntityFrameworkCore;

namespace GitInsight.Infrastructure.Tests;

/// <summary>
/// Regression tests for the tenant-id capture bug — see
/// reviews/sync-optimization-review.md (pre-existing concerns) and
/// reviews/issue-003-no-sync-tests.md test case #12.
///
/// Pre-fix: GitInsightDbContext captured tenantContext.TenantId in its constructor.
/// SyncBackgroundService and every webhook processor resolve the DbContext from
/// a DI scope BEFORE calling tenantContext.SetTenant(...), so the captured value
/// was always Guid.Empty for those code paths. The query filters then ran as
/// "platform admin" (no scoping), and the SaveChangesAsync backfill did nothing.
///
/// These tests construct the DbContext with an empty TenantContext, set the tenant
/// AFTER construction (mimicking production wiring), and assert that scoping and
/// backfill use the LATEST tenant id rather than the captured one.
/// </summary>
public sealed class GitInsightDbContextTenantScopingTests
{
    [Fact]
    public async Task SaveChangesAsync_BackfillsTenantId_WhenSetAfterConstruction()
    {
        var tenantId = Guid.NewGuid();
        var tenantContext = new TenantContext();
        using var db = CreateDbContext(tenantContext);

        // Production sequence: DbContext is resolved first, then the tenant is set.
        tenantContext.SetTenant(tenantId);

        var repositoryId = Guid.NewGuid();
        db.Issues.Add(new Issue
        {
            Id = Guid.NewGuid(),
            RepositoryId = repositoryId,
            GitHubId = 1,
            Number = 1,
            Title = "issue",
            AuthorLogin = "alice",
            State = IssueState.Open,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });
        db.Labels.Add(new Label
        {
            Id = Guid.NewGuid(),
            RepositoryId = repositoryId,
            GitHubId = 2,
            Name = "bug",
            Color = "ff0000",
        });
        db.Milestones.Add(new Milestone
        {
            Id = Guid.NewGuid(),
            RepositoryId = repositoryId,
            GitHubId = 3,
            Title = "v1",
            State = MilestoneState.Open,
        });

        await db.SaveChangesAsync();

        db.Issues.IgnoreQueryFilters().Single().TenantId.Should().Be(tenantId);
        db.Labels.IgnoreQueryFilters().Single().TenantId.Should().Be(tenantId);
        db.Milestones.IgnoreQueryFilters().Single().TenantId.Should().Be(tenantId);
    }

    [Fact]
    public async Task QueryFilter_ScopesByCurrentTenant_WhenSetAfterConstruction()
    {
        var dbName = Guid.NewGuid().ToString();
        var tenantA = Guid.NewGuid();
        var tenantB = Guid.NewGuid();

        // Seed tenant A's row through one DbContext where the tenant is set late.
        var contextA = new TenantContext();
        using (var db = CreateDbContext(contextA, dbName))
        {
            contextA.SetTenant(tenantA);
            db.Issues.Add(NewIssue(tenantA));
            await db.SaveChangesAsync();
        }

        // Seed tenant B's row through a different DbContext.
        var contextB = new TenantContext();
        using (var db = CreateDbContext(contextB, dbName))
        {
            contextB.SetTenant(tenantB);
            db.Issues.Add(NewIssue(tenantB));
            await db.SaveChangesAsync();
        }

        // Tenant A's DbContext must only see tenant A's row through the query filter,
        // even though both rows live in the same underlying store.
        var contextAReader = new TenantContext();
        using (var db = CreateDbContext(contextAReader, dbName))
        {
            contextAReader.SetTenant(tenantA);
            var visible = await db.Issues.ToListAsync();
            visible.Should().HaveCount(1);
            visible.Single().TenantId.Should().Be(tenantA);
        }
    }

    [Fact]
    public void AssertTenantMatches_UsesCurrentTenantId_NotCapturedAtConstruction()
    {
        var tenantId = Guid.NewGuid();
        var tenantContext = new TenantContext();
        using var db = CreateDbContext(tenantContext);

        // Before SetTenant: caller is treated as platform admin — any id is allowed.
        db.Invoking(x => x.AssertTenantMatches(Guid.NewGuid())).Should().NotThrow();

        // After SetTenant: mismatched id throws; matching id passes.
        tenantContext.SetTenant(tenantId);
        db.Invoking(x => x.AssertTenantMatches(Guid.NewGuid())).Should().Throw<UnauthorizedAccessException>();
        db.Invoking(x => x.AssertTenantMatches(tenantId)).Should().NotThrow();
    }

    private static Issue NewIssue(Guid tenantId) => new()
    {
        Id = Guid.NewGuid(),
        TenantId = tenantId,
        RepositoryId = Guid.NewGuid(),
        GitHubId = Random.Shared.NextInt64(1, long.MaxValue),
        Number = 1,
        Title = "issue",
        AuthorLogin = "alice",
        State = IssueState.Open,
        CreatedAt = DateTimeOffset.UtcNow,
        UpdatedAt = DateTimeOffset.UtcNow,
    };

    private static GitInsightDbContext CreateDbContext(ITenantContext tenantContext, string? dbName = null)
    {
        var options = new DbContextOptionsBuilder<GitInsightDbContext>()
            .UseInMemoryDatabase(dbName ?? Guid.NewGuid().ToString())
            .Options;
        return new GitInsightDbContext(options, tenantContext);
    }
}
