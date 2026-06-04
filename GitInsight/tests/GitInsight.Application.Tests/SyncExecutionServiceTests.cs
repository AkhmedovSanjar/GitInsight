using System.Net;
using FluentAssertions;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace GitInsight.Application.Tests;

/// <summary>
/// Behavioral tests for <see cref="SyncExecutionService"/>. Hand-rolled fakes mirror the
/// project's convention (no Moq/NSubstitute). The fakes deliberately re-implement upsert
/// semantics (not the `Items.Clear(); Items.AddRange(...)` shortcut seen elsewhere in the
/// test project) because these tests rely on cross-call preservation of <c>LastSyncAt</c>
/// and on multi-repo data not getting clobbered.
/// </summary>
public sealed class SyncExecutionServiceTests
{
    [Fact]
    public async Task ExecuteJobAsync_NewRepo_PersistsMaxUpdatedAtWatermark()
    {
        var fixture = new SyncFixture();
        var oldest = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var middle = new DateTimeOffset(2026, 3, 15, 12, 0, 0, TimeSpan.Zero);
        var newest = new DateTimeOffset(2026, 5, 20, 9, 30, 0, TimeSpan.Zero);

        fixture.SetupRepo("acme/widgets",
            issues: [
                Issues.Create(id: 100, updatedAt: oldest),
                Issues.Create(id: 101, updatedAt: middle),
                Issues.Create(id: 102, updatedAt: newest),
            ],
            commits: []);

        await fixture.ExecuteAsync();

        var stored = fixture.Repositories.Items.Single();
        stored.LastSyncAt.Should().Be(newest, because: "watermark must be max(issue.updated_at), not wall-clock UtcNow");
    }

    [Fact]
    public async Task ExecuteJobAsync_SecondRun_PassesPreviousWatermarkAsSince()
    {
        var fixture = new SyncFixture();
        var previousWatermark = new DateTimeOffset(2026, 4, 1, 8, 0, 0, TimeSpan.Zero);

        // Pre-seed the repo with a previous-sync watermark. The fake preserves LastSyncAt on
        // upsert (mirroring EfRepositoryRepository's "do NOT touch LastSyncAt" comment).
        fixture.SeedExistingRepo("acme/widgets", gitHubId: 555, lastSyncAt: previousWatermark);
        fixture.SetupRepo("acme/widgets", gitHubId: 555,
            issues: [Issues.Create(id: 200, updatedAt: previousWatermark.AddDays(1))],
            commits: []);

        await fixture.ExecuteAsync();

        var call = fixture.GitHub.IssuesCalls.Should().ContainSingle(c => c.FullName == "acme/widgets" && c.Page == 1).Subject;
        call.Since.Should().Be(previousWatermark, because: "second sync must request only the delta since the previous watermark");
    }

    [Fact]
    public async Task ExecuteJobAsync_MilestoneInIssue_BackfillsMilestoneAndLinksIssue()
    {
        var fixture = new SyncFixture();
        var milestone = new GitHubIssueMilestone(Id: 9001, Title: "v1.0", State: "open", DueOn: null);

        fixture.SetupRepo("acme/widgets",
            issues: [
                Issues.Create(id: 300, milestone: milestone),
                Issues.Create(id: 301, milestone: milestone),
            ],
            commits: []);

        await fixture.ExecuteAsync();

        fixture.Milestones.Items.Should().ContainSingle(m => m.GitHubId == 9001)
            .Which.Title.Should().Be("v1.0");

        var milestoneRow = fixture.Milestones.Items.Single(m => m.GitHubId == 9001);
        fixture.Issues.Items.Should().HaveCount(2);
        fixture.Issues.Items.Should().OnlyContain(i => i.MilestoneId == milestoneRow.Id);
    }

    [Fact]
    public async Task ExecuteJobAsync_OneRepoTimesOut_OtherReposPersistAndJobIsPartial()
    {
        // BUG-001 regression: HttpClient.Timeout throws TaskCanceledException, NOT
        // HttpRequestException. Before the fix this escaped Task.WhenAll and failed the
        // whole sync. After the fix it is caught per-repo, classified as a failure for
        // just that repo, and the other repos in the batch land normally.
        var fixture = new SyncFixture();

        fixture.SetupRepo("acme/good",
            issues: [Issues.Create(id: 1)],
            commits: [Commits.Create("sha-good")]);

        fixture.SetupFailingRepo("acme/bad",
            issuesThrow: new TaskCanceledException("simulated HttpClient timeout"));

        await fixture.ExecuteAsync();

        // (a) The healthy repo's data landed.
        fixture.Issues.Items.Should().ContainSingle(i => i.GitHubId == 1);
        fixture.CommitActivities.Items.Should().ContainSingle(c => c.Sha == "sha-good");

        // (b) Job is Partial, not Failed.
        fixture.Job.Status.Should().Be(SyncStatus.Partial);
        fixture.Job.ErrorMessage.Should().Contain("acme/bad", because: "the failed repo's full name should appear in the user-visible error");

        // (c) Connection.LastSyncAt is NOT advanced on partial success (BUG-009).
        fixture.Connection.LastSyncAt.Should().BeNull();
    }

    [Fact]
    public async Task ExecuteJobAsync_CommitWriteFails_WatermarkNotAdvanced()
    {
        // BUG-002 regression: previously the watermark advanced immediately after the
        // issues write, so a crash in the commits write left the watermark moved without
        // commits persisted. The next sync's commitSince = watermark − 1h would silently
        // skip commits older than that 1h margin.
        var fixture = new SyncFixture();
        var previousWatermark = new DateTimeOffset(2026, 2, 1, 0, 0, 0, TimeSpan.Zero);
        var newIssueUpdated = new DateTimeOffset(2026, 5, 1, 0, 0, 0, TimeSpan.Zero);

        fixture.SeedExistingRepo("acme/widgets", gitHubId: 777, lastSyncAt: previousWatermark);
        fixture.SetupRepo("acme/widgets", gitHubId: 777,
            issues: [Issues.Create(id: 400, updatedAt: newIssueUpdated)],
            commits: [Commits.Create("sha-x")]);

        fixture.CommitActivities.ThrowOnNextUpsert = new InvalidOperationException("simulated DB blip");

        var act = async () => await fixture.ExecuteAsync();

        await act.Should().ThrowAsync<InvalidOperationException>();

        // (a) Issues did get persisted (they're written before commits).
        fixture.Issues.Items.Should().ContainSingle(i => i.GitHubId == 400);

        // (b) Watermark is UNCHANGED — the deferred UpdateLastSyncAtAsync never ran.
        var stored = fixture.Repositories.Items.Single(r => r.GitHubId == 777);
        stored.LastSyncAt.Should().Be(previousWatermark,
            because: "the watermark advance is deferred until after the commits write succeeds");

        // (c) Job is Failed (the outer catch fires + re-throws).
        fixture.Job.Status.Should().Be(SyncStatus.Failed);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ExecuteJobAsync_UpdatesConnectionLastSyncAt_OnlyWhenAllReposSucceed(bool allSucceed)
    {
        // BUG-009 regression matrix.
        var fixture = new SyncFixture();
        fixture.SetupRepo("acme/alpha", issues: [Issues.Create(id: 10)], commits: []);

        if (allSucceed)
        {
            fixture.SetupRepo("acme/beta", issues: [Issues.Create(id: 11)], commits: []);
        }
        else
        {
            fixture.SetupFailingRepo("acme/beta", issuesThrow: new HttpRequestException("404", inner: null, statusCode: HttpStatusCode.NotFound));
        }

        await fixture.ExecuteAsync();

        if (allSucceed)
        {
            fixture.Connection.LastSyncAt.Should().NotBeNull("a fully successful sync must advertise itself on the Connections UI");
            fixture.Job.Status.Should().Be(SyncStatus.Completed);
        }
        else
        {
            fixture.Connection.LastSyncAt.Should().BeNull("a partial sync must NOT claim a successful sync on the UI");
            fixture.Job.Status.Should().Be(SyncStatus.Partial);
        }
    }

    [Fact]
    public async Task ExecuteJobAsync_RepoHasOnlyCommits_AdvancesWatermarkToMaxCommittedDate()
    {
        // BUG-005 regression: previously, a repo with only commits (no issue traffic) kept
        // LastSyncAt = null forever, so every sync re-pulled the full 1-year commit window.
        var fixture = new SyncFixture();
        var earlier = new DateTimeOffset(2026, 4, 10, 12, 0, 0, TimeSpan.Zero);
        var later = new DateTimeOffset(2026, 5, 18, 8, 0, 0, TimeSpan.Zero);

        fixture.SetupRepo("acme/widgets",
            issues: [],
            commits: [
                Commits.Create("sha-old", committedAt: earlier),
                Commits.Create("sha-new", committedAt: later),
            ]);

        await fixture.ExecuteAsync();

        var stored = fixture.Repositories.Items.Single();
        stored.LastSyncAt.Should().Be(later,
            because: "commit-only syncs must advance the watermark to max(committedDate) instead of staying null");
    }

    [Fact]
    public async Task ExecuteJobAsync_ManyReposFail_ErrorMessageCappedWithEllipsis()
    {
        // BUG-006 regression: a tenant with a revoked token used to get every repo name
        // concatenated into ErrorMessage. Cap at 20 + "(+N more)".
        var fixture = new SyncFixture();
        for (var i = 1; i <= 25; i++)
        {
            fixture.SetupFailingRepo(
                $"acme/repo{i:D2}",
                issuesThrow: new HttpRequestException("auth", inner: null, statusCode: HttpStatusCode.Unauthorized));
        }

        await fixture.ExecuteAsync();

        fixture.Job.Status.Should().Be(SyncStatus.Partial);
        fixture.Job.ErrorMessage.Should().NotBeNull();
        var msg = fixture.Job.ErrorMessage!;

        msg.Should().Contain("acme/repo01");
        msg.Should().Contain("acme/repo20");
        msg.Should().NotContain("acme/repo21", because: "only the first 20 repos go into the summary verbatim");
        msg.Should().Contain("(+5 more)", because: "the remaining 5 must be summarized");
    }

    [Fact]
    public async Task ExecuteJobAsync_HostShutdownCancellation_DoesNotMarkJobFailed()
    {
        // Host shutdown (SyncBackgroundService stoppingToken fires) must NOT strand the job in
        // Failed — it's perfectly recoverable on the next run. Status should remain Running so
        // ErrorMessage is not set and the job stays eligible for re-pickup.
        var fixture = new SyncFixture();
        using var cts = new CancellationTokenSource();

        fixture.SetupFailingRepo("acme/widgets",
            issuesThrow: new OperationCanceledException("host shutdown"));

        // Cancel before execution so the catch's `when` predicate sees IsCancellationRequested=true.
        cts.Cancel();

        var act = async () => await fixture.ExecuteAsync(cts.Token);

        await act.Should().ThrowAsync<OperationCanceledException>();

        fixture.Job.Status.Should().Be(SyncStatus.Running,
            because: "a shutdown-triggered cancellation must not mark the job Failed");
        fixture.Job.ErrorMessage.Should().BeNull();
        fixture.Job.CompletedAt.Should().BeNull();
    }

    [Theory]
    [InlineData(HttpStatusCode.NotFound, LogLevel.Warning)]
    [InlineData(HttpStatusCode.Unauthorized, LogLevel.Error)]
    [InlineData(HttpStatusCode.Forbidden, LogLevel.Error)]
    [InlineData(HttpStatusCode.InternalServerError, LogLevel.Error)]
    public async Task ExecuteJobAsync_RepoFailureLogClassification(HttpStatusCode status, LogLevel expectedLevel)
    {
        // BUG-007 regression: 404 (repo gone) deserves a Warning; 401/403 (token issue) and
        // 5xx (GitHub outage after retries) deserve Error so they surface in operator alerting.
        var fixture = new SyncFixture();
        var logger = new CapturingLogger<SyncExecutionService>();
        fixture.Logger = logger;

        fixture.SetupFailingRepo("acme/widgets",
            issuesThrow: new HttpRequestException($"http {status}", inner: null, statusCode: status));

        await fixture.ExecuteAsync();

        var entry = logger.Entries.Should().ContainSingle(e => e.Message.Contains("acme/widgets")).Subject;
        entry.Level.Should().Be(expectedLevel);
    }

    [Fact]
    public async Task ExecuteJobAsync_PullRequestsAndCheckRuns_Persisted()
    {
        var fixture = new SyncFixture();
        var pr = Pulls.Create(id: 50, number: 7, title: "Add feature", headSha: "sha-abc");
        var failingCheck = Checks.Create(id: 9001, name: "ci/tests", conclusion: "failure", headSha: "sha-abc");
        var passingCheck = Checks.Create(id: 9002, name: "ci/lint", conclusion: "success", headSha: "sha-abc");

        fixture.SetupRepo("acme/widgets", issues: [], commits: []);
        fixture.SetupRepoPulls("acme/widgets", [pr], new Dictionary<string, IReadOnlyList<GitHubCheckRun>>
        {
            ["sha-abc"] = [failingCheck, passingCheck],
        });

        await fixture.ExecuteAsync();

        fixture.PullRequests.Items.Should().ContainSingle()
            .Which.HeadSha.Should().Be("sha-abc");
        fixture.CheckRuns.Items.Should().HaveCount(2);
        fixture.CheckRuns.Items.Single(c => c.GitHubId == 9001).Conclusion.Should().Be(CheckConclusion.Failure);
        fixture.CheckRuns.Items.Single(c => c.GitHubId == 9002).Conclusion.Should().Be(CheckConclusion.Success);
        fixture.Job.Status.Should().Be(SyncStatus.Completed);
    }

    [Fact]
    public async Task ExecuteJobAsync_CheckReRunOnSameHeadSha_StaleRowsAreReplacedNotAccumulated()
    {
        // A red→green re-run on the same head SHA must not leave the stale failing row behind.
        // The fix: delete-then-upsert scoped by (PullRequestId, HeadSha) before each upsert.
        var fixture = new SyncFixture();
        var firstPassPr = Pulls.Create(id: 60, number: 9, headSha: "sha-x", updatedAt: new DateTimeOffset(2026, 5, 1, 0, 0, 0, TimeSpan.Zero));
        fixture.SetupRepo("acme/widgets", issues: [], commits: []);

        fixture.SetupRepoPulls("acme/widgets", [firstPassPr], new Dictionary<string, IReadOnlyList<GitHubCheckRun>>
        {
            ["sha-x"] = [Checks.Create(id: 7001, name: "ci/tests", conclusion: "failure", headSha: "sha-x")],
        });
        await fixture.ExecuteAsync();

        fixture.CheckRuns.Items.Should().ContainSingle()
            .Which.Conclusion.Should().Be(CheckConclusion.Failure);

        // Re-run on the same SHA — same name, new GitHubId, now passing. This is the case the
        // delete step guards: re-runs create a NEW check_run row in GitHub even though the name
        // is reused, so without the delete the failing row would survive alongside the new one.
        // The PR's UpdatedAt also moves forward (GitHub bumps it when a check completes), so the
        // watermark filter lets it through on the second pass. Reset the job for re-pickup.
        fixture.Job.Status = SyncStatus.Pending;
        fixture.Job.CompletedAt = null;

        var secondPassPr = Pulls.Create(id: 60, number: 9, headSha: "sha-x", updatedAt: new DateTimeOffset(2026, 5, 2, 0, 0, 0, TimeSpan.Zero));
        fixture.SetupRepoPulls("acme/widgets", [secondPassPr], new Dictionary<string, IReadOnlyList<GitHubCheckRun>>
        {
            ["sha-x"] = [Checks.Create(id: 7002, name: "ci/tests", conclusion: "success", headSha: "sha-x")],
        });
        await fixture.ExecuteAsync();

        fixture.CheckRuns.Items.Should().ContainSingle()
            .Which.Conclusion.Should().Be(CheckConclusion.Success);
        fixture.CheckRuns.DeleteCalls.Should().HaveCount(2, because: "delete-then-upsert runs once per sync per PR on the current head SHA");
    }

    [Fact]
    public async Task ExecuteJobAsync_PullRequestMergedAt_MapsToMergedState()
    {
        // GitHub returns PRs with state="closed" for both merged AND closed-without-merge — the
        // distinguishing signal is the presence of merged_at. Sync must promote those to Merged.
        var fixture = new SyncFixture();
        var mergedAt = new DateTimeOffset(2026, 5, 25, 10, 0, 0, TimeSpan.Zero);
        var pr = Pulls.Create(id: 70, number: 11, state: "closed", mergedAt: mergedAt, headSha: "sha-m");

        fixture.SetupRepo("acme/widgets", issues: [], commits: []);
        fixture.SetupRepoPulls("acme/widgets", [pr]);

        await fixture.ExecuteAsync();

        fixture.PullRequests.Items.Single().State.Should().Be(PullRequestState.Merged);
    }

    private static class Pulls
    {
        public static GitHubPullRequest Create(
            long id,
            int? number = null,
            string title = "PR",
            string state = "open",
            string headSha = "sha-default",
            DateTimeOffset? mergedAt = null,
            DateTimeOffset? updatedAt = null)
        {
            var ts = updatedAt ?? new DateTimeOffset(2026, 5, 1, 0, 0, 0, TimeSpan.Zero);
            return new GitHubPullRequest(
                Id: id,
                Number: number ?? (int)id,
                Title: title,
                State: state,
                IsDraft: false,
                AuthorLogin: "alice",
                HeadSha: headSha,
                HeadRef: "feature",
                BaseRef: "main",
                CreatedAt: ts,
                UpdatedAt: ts,
                ClosedAt: mergedAt,
                MergedAt: mergedAt);
        }
    }

    private static class Checks
    {
        public static GitHubCheckRun Create(
            long id,
            string name,
            string conclusion,
            string headSha,
            string status = "completed")
            => new(
                Id: id,
                Name: name,
                Status: status,
                Conclusion: conclusion,
                HeadSha: headSha,
                StartedAt: null,
                CompletedAt: null,
                DetailsUrl: null);
    }

    // -----------------------------------------------------------------------------------------
    // Helpers
    // -----------------------------------------------------------------------------------------

    private static class Issues
    {
        public static GitHubIssue Create(
            long id,
            DateTimeOffset? updatedAt = null,
            GitHubIssueMilestone? milestone = null)
        {
            var ts = updatedAt ?? new DateTimeOffset(2026, 5, 1, 0, 0, 0, TimeSpan.Zero);
            return new GitHubIssue(
                Id: id,
                Number: (int)id,
                Title: $"Issue {id}",
                Body: null,
                State: "open",
                GitHubIssueType: null,
                AuthorLogin: "alice",
                IsPullRequest: false,
                AssigneeLogins: Array.Empty<string>(),
                CreatedAt: ts,
                UpdatedAt: ts,
                ClosedAt: null,
                Labels: Array.Empty<GitHubIssueLabel>(),
                MilestoneGitHubId: milestone?.Id,
                Milestone: milestone);
        }
    }

    private static class Commits
    {
        public static GitHubCommitActivity Create(string sha, DateTimeOffset? committedAt = null)
            => new(Sha: sha,
                CommittedAt: committedAt ?? new DateTimeOffset(2026, 5, 1, 0, 0, 0, TimeSpan.Zero),
                Additions: 1,
                Deletions: 1,
                AuthorLogin: "alice");
    }

    /// <summary>
    /// Orchestrates the fakes and an executable <see cref="SyncExecutionService"/> for
    /// each test. One fixture per test — no shared state.
    /// </summary>
    private sealed class SyncFixture
    {
        public Guid TenantId { get; } = Guid.NewGuid();
        public FakeTenantContext TenantContext { get; }
        public FakeSyncJobRepository SyncJobs { get; } = new();
        public FakeGitHubConnectionRepository Connections { get; } = new();
        public FakeRepositoryRepository Repositories { get; } = new();
        public FakeLabelRepository Labels { get; } = new();
        public FakeIssueRepository Issues { get; } = new();
        public FakeCommitActivityRepository CommitActivities { get; } = new();
        public FakeMilestoneRepository Milestones { get; } = new();
        public FakeGitHubApiClient GitHub { get; } = new();
        public FakeEncryptionService Encryption { get; } = new();
        public FakeGitHubProjectRepository Projects { get; } = new();
        public FakeOrganizationScopeSettingsRepository OrgScope { get; } = new();
        public FakePullRequestRepository PullRequests { get; } = new();
        public FakeCheckRunRepository CheckRuns { get; } = new();

        /// <summary>
        /// Logger plugged into the constructed service. Defaults to <see cref="NullLogger{T}.Instance"/>;
        /// tests that need to assert log emission can swap in a <see cref="CapturingLogger{T}"/>.
        /// </summary>
        public ILogger<SyncExecutionService> Logger { get; set; } = NullLogger<SyncExecutionService>.Instance;

        public SyncJob Job { get; }
        public GitHubConnection Connection { get; }

        public SyncFixture()
        {
            TenantContext = new FakeTenantContext(TenantId);
            Connection = new GitHubConnection
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                AuthType = AuthType.PersonalAccessToken,
                EncryptedToken = "ciphertext-placeholder",
                GitHubLogin = "alice",
                LastSyncAt = null,
            };
            Connections.Items.Add(Connection);

            Job = new SyncJob
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                ConnectionId = Connection.Id,
                Status = SyncStatus.Pending,
            };
            SyncJobs.Items.Add(Job);
        }

        /// <summary>
        /// Pre-existing repo in the database with a previous-sync watermark. Used to
        /// simulate "second sync run" without round-tripping through ExecuteJobAsync twice.
        /// The upsert during the next sync must preserve this LastSyncAt.
        /// </summary>
        public Repository SeedExistingRepo(string fullName, long gitHubId, DateTimeOffset lastSyncAt)
        {
            var repo = new Repository
            {
                Id = Guid.NewGuid(),
                TenantId = TenantId,
                GitHubId = gitHubId,
                Name = fullName.Split('/')[1],
                FullName = fullName,
                LastSyncAt = lastSyncAt,
            };
            Repositories.Items.Add(repo);
            return repo;
        }

        public void SetupRepo(string fullName, IReadOnlyList<GitHubIssue> issues, IReadOnlyList<GitHubCommitActivity> commits, long? gitHubId = null)
        {
            var id = gitHubId ?? AssignGitHubId(fullName);
            GitHub.Repositories.Add(new GitHubRepository(id, fullName.Split('/')[1], fullName, IsPrivate: false));
            GitHub.RepoResponses[fullName] = new RepoResponse(issues.ToList(), commits.ToList());
        }

        public void SetupFailingRepo(string fullName, Exception issuesThrow, long? gitHubId = null)
        {
            var id = gitHubId ?? AssignGitHubId(fullName);
            GitHub.Repositories.Add(new GitHubRepository(id, fullName.Split('/')[1], fullName, IsPrivate: false));
            GitHub.RepoResponses[fullName] = new RepoResponse([], [], IssuesThrow: issuesThrow);
        }

        private static long AssignGitHubId(string fullName)
            // Deterministic non-clashing ID from the name; tests can pin one explicitly via the parameter.
            => Math.Abs((long)fullName.GetHashCode()) + 1_000_000;

        public Task ExecuteAsync(CancellationToken cancellationToken = default)
        {
            var service = new SyncExecutionService(
                TenantContext, SyncJobs, Connections, Repositories, Labels,
                Issues, CommitActivities, Milestones, GitHub, Encryption,
                Projects, OrgScope, PullRequests, CheckRuns, Logger);

            return service.ExecuteJobAsync(TenantId, Job.Id, cancellationToken);
        }

        public void SetupRepoPulls(string fullName, IReadOnlyList<GitHubPullRequest> pulls, IDictionary<string, IReadOnlyList<GitHubCheckRun>>? checksByHeadSha = null)
        {
            if (!GitHub.RepoResponses.TryGetValue(fullName, out var existing))
            {
                // Caller didn't seed the base repo response yet — set up the entry.
                SetupRepo(fullName, issues: [], commits: []);
                existing = GitHub.RepoResponses[fullName];
            }

            GitHub.RepoResponses[fullName] = existing with { PullRequests = pulls.ToList() };

            if (checksByHeadSha is not null)
            {
                foreach (var (sha, runs) in checksByHeadSha)
                {
                    GitHub.CheckRunsByHeadSha[(fullName, sha)] = runs;
                }
            }
        }
    }

    // -----------------------------------------------------------------------------------------
    // Fakes — true upserts (not Items.Clear()/AddRange()), preserve LastSyncAt, etc.
    // -----------------------------------------------------------------------------------------

    private sealed class FakeTenantContext(Guid initialTenantId) : ITenantContext
    {
        public Guid TenantId { get; private set; } = initialTenantId;
        public string? TenantSlug { get; private set; }

        public void SetTenant(Guid tenantId, string? tenantSlug = null)
        {
            TenantId = tenantId;
            TenantSlug = tenantSlug;
        }
    }

    private sealed class FakeSyncJobRepository : ISyncJobRepository
    {
        public List<SyncJob> Items { get; } = [];

        public Task<SyncJob?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<SyncJob>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<SyncJob>>(Items.Where(x => x.TenantId == tenantId).ToList());

        public Task<IReadOnlyList<SyncJob>> ListByStatusAsync(Guid tenantId, SyncStatus status, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<SyncJob>>(Items.Where(x => x.TenantId == tenantId && x.Status == status).ToList());

        public Task AddAsync(SyncJob job, CancellationToken cancellationToken = default)
        {
            Items.Add(job);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(SyncJob job, CancellationToken cancellationToken = default)
        {
            // Job objects are mutated in place by SyncExecutionService — same reference is in
            // the list, so we don't need to replace anything here.
            return Task.CompletedTask;
        }
    }

    private sealed class FakeGitHubConnectionRepository : IGitHubConnectionRepository
    {
        public List<GitHubConnection> Items { get; } = [];

        public Task<IReadOnlyList<GitHubConnection>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubConnection>>(Items.Where(x => x.TenantId == tenantId).ToList());

        public Task<GitHubConnection?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<GitHubConnection>> ListByGitHubLoginAsync(string gitHubLogin, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubConnection>>(Items.Where(x => x.GitHubLogin == gitHubLogin).ToList());

        public Task AddAsync(GitHubConnection connection, CancellationToken cancellationToken = default)
        {
            Items.Add(connection);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(GitHubConnection connection, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
        {
            Items.RemoveAll(x => x.Id == id);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeRepositoryRepository : IRepositoryRepository
    {
        public List<Repository> Items { get; } = [];

        public Task<Repository?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Repository>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Repository>>(Items.Where(x => x.TenantId == tenantId).OrderBy(x => x.FullName).ToList());

        public Task UpsertRangeAsync(IEnumerable<Repository> repositories, CancellationToken cancellationToken = default)
        {
            // Mirror EfRepositoryRepository: preserve LastSyncAt on existing rows.
            foreach (var incoming in repositories)
            {
                var existing = Items.FirstOrDefault(x => x.TenantId == incoming.TenantId && x.GitHubId == incoming.GitHubId);
                if (existing is null)
                {
                    Items.Add(incoming);
                }
                else
                {
                    existing.Name = incoming.Name;
                    existing.FullName = incoming.FullName;
                    existing.Description = incoming.Description;
                    existing.StarCount = incoming.StarCount;
                    existing.ForkCount = incoming.ForkCount;
                    // Deliberately do NOT touch LastSyncAt — matches the production code.
                }
            }
            return Task.CompletedTask;
        }

        public Task UpdateLastSyncAtAsync(Guid repositoryId, DateTimeOffset lastSyncAt, CancellationToken cancellationToken = default)
        {
            var repo = Items.FirstOrDefault(x => x.Id == repositoryId);
            if (repo is null) return Task.CompletedTask;
            if (repo.LastSyncAt is null || lastSyncAt > repo.LastSyncAt.Value)
            {
                repo.LastSyncAt = lastSyncAt;
            }
            return Task.CompletedTask;
        }
    }

    private sealed class FakeLabelRepository : ILabelRepository
    {
        public List<Label> Items { get; } = [];

        public Task UpsertAsync(Label label, CancellationToken cancellationToken = default)
            => UpsertRangeAsync([label], cancellationToken);

        public Task UpsertRangeAsync(IEnumerable<Label> labels, CancellationToken cancellationToken = default)
        {
            foreach (var incoming in labels)
            {
                Items.RemoveAll(x => x.RepositoryId == incoming.RepositoryId && x.GitHubId == incoming.GitHubId);
                Items.Add(incoming);
            }
            return Task.CompletedTask;
        }

        public Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default)
        {
            Items.RemoveAll(x => x.RepositoryId == repositoryId && x.GitHubId == gitHubId);
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<Label>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Label>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task<IReadOnlyList<Label>> ListByTenantAsync(Guid tenantId, string? search = null, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Label>>([]);
    }

    private sealed class FakeIssueRepository : IIssueRepository
    {
        public List<Issue> Items { get; } = [];

        public Task<Issue?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<Issue>> ListByRepositoryAsync(Guid repositoryId, int skip, int take, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => x.RepositoryId == repositoryId).Skip(skip).Take(take).ToList());

        public Task<IReadOnlyList<Issue>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Issue>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(
                Items.Where(x => repositoryIds.Contains(x.RepositoryId)).GroupBy(x => x.RepositoryId).ToDictionary(g => g.Key, g => g.Count()));

        public Task UpsertRangeAsync(IEnumerable<Issue> issues, CancellationToken cancellationToken = default)
        {
            foreach (var incoming in issues)
            {
                Items.RemoveAll(x => x.RepositoryId == incoming.RepositoryId && x.GitHubId == incoming.GitHubId);
                Items.Add(incoming);
            }
            return Task.CompletedTask;
        }
    }

    private sealed class FakeCommitActivityRepository : ICommitActivityRepository
    {
        public List<CommitActivity> Items { get; } = [];
        public Exception? ThrowOnNextUpsert { get; set; }

        public Task<IReadOnlyList<CommitActivity>> ListByRepositoryAsync(Guid repositoryId, DateTime from, DateTime to, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<CommitActivity>>(Items.Where(x => x.RepositoryId == repositoryId).ToList());

        public Task<IReadOnlyList<CommitActivity>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, DateTime from, DateTime to, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<CommitActivity>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task UpsertRangeAsync(IEnumerable<CommitActivity> commits, CancellationToken cancellationToken = default)
        {
            if (ThrowOnNextUpsert is { } ex)
            {
                ThrowOnNextUpsert = null;
                throw ex;
            }
            foreach (var incoming in commits)
            {
                Items.RemoveAll(x => x.RepositoryId == incoming.RepositoryId && x.Sha == incoming.Sha);
                Items.Add(incoming);
            }
            return Task.CompletedTask;
        }
    }

    private sealed class FakeMilestoneRepository : IMilestoneRepository
    {
        public List<Milestone> Items { get; } = [];

        public Task UpsertAsync(Milestone milestone, CancellationToken cancellationToken = default)
            => UpsertRangeAsync([milestone], cancellationToken);

        public Task UpsertRangeAsync(IEnumerable<Milestone> milestones, CancellationToken cancellationToken = default)
        {
            foreach (var incoming in milestones)
            {
                Items.RemoveAll(x => x.RepositoryId == incoming.RepositoryId && x.GitHubId == incoming.GitHubId);
                Items.Add(incoming);
            }
            return Task.CompletedTask;
        }

        public Task DeleteByGitHubIdAsync(Guid repositoryId, long gitHubId, CancellationToken cancellationToken = default)
        {
            Items.RemoveAll(x => x.RepositoryId == repositoryId && x.GitHubId == gitHubId);
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<Milestone>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<Milestone>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());
    }

    private sealed class FakeGitHubProjectRepository : IGitHubProjectRepository
    {
        public List<GitHubProject> Items { get; } = [];

        public Task<IReadOnlyList<GitHubProject>> ListByTenantAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProject>>(Items.Where(x => x.TenantId == tenantId).ToList());

        public Task<IReadOnlyList<GitHubProject>> ListByIdsAsync(Guid tenantId, IReadOnlyCollection<Guid> projectIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProject>>(Items.Where(x => x.TenantId == tenantId && projectIds.Contains(x.Id)).ToList());

        public Task<IReadOnlyDictionary<Guid, int>> CountByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, int>>(new Dictionary<Guid, int>());

        public Task UpsertRangeAsync(IEnumerable<GitHubProject> projects, CancellationToken cancellationToken = default)
        {
            Items.AddRange(projects);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeOrganizationScopeSettingsRepository : IOrganizationScopeSettingsRepository
    {
        public OrganizationScopeSettings? Configured { get; set; }

        public Task<OrganizationScopeSettings> GetOrCreateAsync(Guid tenantId, CancellationToken cancellationToken = default)
            => Task.FromResult(Configured ?? new OrganizationScopeSettings { Id = Guid.NewGuid(), TenantId = tenantId, SelectedOrganizations = [] });

        public Task UpdateAsync(OrganizationScopeSettings settings, CancellationToken cancellationToken = default)
        {
            Configured = settings;
            return Task.CompletedTask;
        }
    }

    private sealed class FakeEncryptionService : IEncryptionService
    {
        public string Encrypt(string plaintext) => plaintext;
        public string Decrypt(string cipherText) => cipherText;
    }

    /// <summary>
    /// Captures every log call (level + formatted message + exception) so tests can assert
    /// on classification behavior. The default fixture uses <see cref="NullLogger{T}"/>;
    /// tests opt into capture by setting <c>fixture.Logger = new CapturingLogger&lt;...&gt;()</c>.
    /// </summary>
    private sealed class CapturingLogger<T> : ILogger<T>
    {
        public List<(LogLevel Level, string Message, Exception? Exception)> Entries { get; } = [];

        public IDisposable BeginScope<TState>(TState state) where TState : notnull => NullScope.Instance;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
            => Entries.Add((logLevel, formatter(state, exception), exception));

        private sealed class NullScope : IDisposable
        {
            public static readonly NullScope Instance = new();
            public void Dispose() { }
        }
    }

    /// <summary>
    /// Per-repo response fixture for <see cref="FakeGitHubApiClient"/>.
    /// </summary>
    public sealed record RepoResponse(
        List<GitHubIssue> Issues,
        List<GitHubCommitActivity> Commits,
        Exception? IssuesThrow = null,
        Exception? CommitsThrow = null,
        List<GitHubPullRequest>? PullRequests = null);

    public sealed record ListIssuesCall(string FullName, DateTimeOffset? Since, int Page);
    public sealed record ListCommitsCall(string FullName, DateTimeOffset? Since);

    private sealed class FakeGitHubApiClient : IGitHubApiClient
    {
        public Dictionary<string, RepoResponse> RepoResponses { get; } = new(StringComparer.OrdinalIgnoreCase);
        public List<ListIssuesCall> IssuesCalls { get; } = [];
        public List<ListCommitsCall> CommitsCalls { get; } = [];
        public List<GitHubRepository> Repositories { get; } = [];
        public List<GitHubOrganization> Organizations { get; } = [];
        public List<GitHubProjectV2> Projects { get; } = [];

        public Task<GitHubUser> GetAuthenticatedUserAsync(string token, CancellationToken cancellationToken = default)
            => Task.FromResult(new GitHubUser(1, "alice"));

        public Task<IReadOnlyList<GitHubRepository>> ListRepositoriesAsync(string token, int page, int perPage, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubRepository>>(page == 1 ? Repositories : []);

        public Task<IReadOnlyList<GitHubOrganization>> ListUserOrganizationsAsync(string token, int page, int perPage, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubOrganization>>(page == 1 ? Organizations : []);

        public Task<IReadOnlyList<GitHubRepository>> ListOrganizationRepositoriesAsync(string token, string org, int page, int perPage, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubRepository>>([]);

        public Task<IReadOnlyList<GitHubIssue>> ListIssuesAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default)
        {
            var fullName = $"{owner}/{repo}";
            IssuesCalls.Add(new ListIssuesCall(fullName, since, page));
            if (!RepoResponses.TryGetValue(fullName, out var response))
            {
                return Task.FromResult<IReadOnlyList<GitHubIssue>>([]);
            }
            if (response.IssuesThrow is { } ex)
            {
                throw ex;
            }
            // Honor pagination — the caller loops until it sees `< perPage`. We return the
            // whole configured list on page 1 and an empty list afterward. Tests don't exceed
            // 100 issues so this is sufficient.
            return Task.FromResult<IReadOnlyList<GitHubIssue>>(page == 1 ? response.Issues : []);
        }

        public Task<IReadOnlyList<GitHubProjectV2>> ListProjectsV2Async(string token, string owner, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<GitHubProjectV2>>(Projects);

        public Task<IReadOnlyList<GitHubCommitActivity>> ListCommitActivityAsync(string token, string owner, string repo, DateTimeOffset? since, CancellationToken cancellationToken = default)
        {
            var fullName = $"{owner}/{repo}";
            CommitsCalls.Add(new ListCommitsCall(fullName, since));
            if (!RepoResponses.TryGetValue(fullName, out var response))
            {
                return Task.FromResult<IReadOnlyList<GitHubCommitActivity>>([]);
            }
            if (response.CommitsThrow is { } ex)
            {
                throw ex;
            }
            return Task.FromResult<IReadOnlyList<GitHubCommitActivity>>(response.Commits);
        }

        public Dictionary<(string FullName, string HeadSha), IReadOnlyList<GitHubCheckRun>> CheckRunsByHeadSha { get; } = new();
        public List<(string FullName, int Page)> PullsCalls { get; } = [];

        public Task<IReadOnlyList<GitHubPullRequest>> ListPullRequestsAsync(string token, string owner, string repo, DateTimeOffset? since, int page, int perPage, CancellationToken cancellationToken = default)
        {
            var fullName = $"{owner}/{repo}";
            PullsCalls.Add((fullName, page));
            if (!RepoResponses.TryGetValue(fullName, out var response))
            {
                return Task.FromResult<IReadOnlyList<GitHubPullRequest>>([]);
            }
            if (response.IssuesThrow is { } ex)
            {
                throw ex;
            }
            var pulls = response.PullRequests ?? [];
            return Task.FromResult<IReadOnlyList<GitHubPullRequest>>(page == 1 ? pulls : []);
        }

        public Task<IReadOnlyList<GitHubCheckRun>> ListCheckRunsForRefAsync(string token, string owner, string repo, string @ref, int page, int perPage, CancellationToken cancellationToken = default)
        {
            var fullName = $"{owner}/{repo}";
            if (page > 1)
            {
                return Task.FromResult<IReadOnlyList<GitHubCheckRun>>([]);
            }
            return Task.FromResult(CheckRunsByHeadSha.TryGetValue((fullName, @ref), out var runs) ? runs : []);
        }
    }

    private sealed class FakePullRequestRepository : IPullRequestRepository
    {
        public List<PullRequest> Items { get; } = [];

        public Task<PullRequest?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
            => Task.FromResult(Items.FirstOrDefault(x => x.Id == id));

        public Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<PullRequest>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task<IReadOnlyList<PullRequest>> ListByRepositoryIdsWithChecksAsync(IReadOnlyCollection<Guid> repositoryIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<PullRequest>>(Items.Where(x => repositoryIds.Contains(x.RepositoryId)).ToList());

        public Task UpsertRangeAsync(IEnumerable<PullRequest> pullRequests, CancellationToken cancellationToken = default)
        {
            foreach (var incoming in pullRequests)
            {
                var existing = Items.FirstOrDefault(x => x.RepositoryId == incoming.RepositoryId && x.GitHubId == incoming.GitHubId);
                if (existing is null)
                {
                    Items.Add(incoming);
                }
                else
                {
                    // Preserve Id so the FK lookup after upsert resolves to the same row —
                    // matches the EF repository's resolve-by-(RepositoryId, GitHubId) behavior.
                    existing.Title = incoming.Title;
                    existing.State = incoming.State;
                    existing.IsDraft = incoming.IsDraft;
                    existing.AuthorLogin = incoming.AuthorLogin;
                    existing.HeadSha = incoming.HeadSha;
                    existing.HeadRef = incoming.HeadRef;
                    existing.BaseRef = incoming.BaseRef;
                    existing.UpdatedAt = incoming.UpdatedAt;
                    existing.ClosedAt = incoming.ClosedAt;
                    existing.MergedAt = incoming.MergedAt;
                }
            }
            return Task.CompletedTask;
        }
    }

    private sealed class FakeCheckRunRepository : ICheckRunRepository
    {
        public List<CheckRun> Items { get; } = [];
        public List<(Guid PullRequestId, string HeadSha)> DeleteCalls { get; } = [];

        public Task<IReadOnlyList<CheckRun>> ListByPullRequestIdsAsync(IReadOnlyCollection<Guid> pullRequestIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<CheckRun>>(Items.Where(x => pullRequestIds.Contains(x.PullRequestId)).ToList());

        public Task DeleteByPullRequestAndHeadShaAsync(Guid pullRequestId, string headSha, CancellationToken cancellationToken = default)
        {
            DeleteCalls.Add((pullRequestId, headSha));
            Items.RemoveAll(x => x.PullRequestId == pullRequestId && x.HeadSha == headSha);
            return Task.CompletedTask;
        }

        public Task UpsertRangeAsync(IEnumerable<CheckRun> checkRuns, CancellationToken cancellationToken = default)
        {
            foreach (var incoming in checkRuns)
            {
                Items.RemoveAll(x => x.PullRequestId == incoming.PullRequestId && x.GitHubId == incoming.GitHubId);
                Items.Add(incoming);
            }
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<FlakyCheckAggregate>> ListFlakyChecksByRepositoryIdsAsync(IReadOnlyCollection<Guid> repositoryIds, int minFailingPrs, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<FlakyCheckAggregate>>([]);
    }
}
