using GitInsight.Application.DTOs;
using GitInsight.Application.Interfaces;
using GitInsight.Domain.Enums;
using GitInsight.Domain.Interfaces;

namespace GitInsight.Application.Services;

public sealed class IntelligenceService(
    IIssueRepository issues,
    IRepositoryRepository repositories) : IIntelligenceService
{
    public async Task<IReadOnlyList<PriorityScoreDto>> GetPriorityScoresAsync(Guid repositoryId, CancellationToken cancellationToken = default)
    {
        var repoIssues = await issues.ListByRepositoryAsync(repositoryId, 0, 500, cancellationToken);
        var openIssues = repoIssues.Where(i => i.State == IssueState.Open && !i.IsPullRequest).ToList();

        var scores = new List<PriorityScoreDto>();
        var now = DateTimeOffset.UtcNow;

        foreach (var issue in openIssues)
        {
            var score = 0.0;

            // Age factor: older issues get higher priority (max 30 points)
            var ageDays = (now - issue.CreatedAt).TotalDays;
            score += Math.Min(ageDays / 10.0, 30.0);

            // Staleness factor: not updated recently (max 20 points)
            var staleDays = (now - issue.UpdatedAt).TotalDays;
            score += Math.Min(staleDays / 7.0, 20.0);

            // Label severity: bug/critical/urgent labels boost priority (max 30 points)
            var labelNames = issue.Labels.Select(l => l.Name.ToLowerInvariant()).ToList();
            if (labelNames.Any(l => l.Contains("critical") || l.Contains("urgent") || l.Contains("p0")))
                score += 30;
            else if (labelNames.Any(l => l.Contains("bug") || l.Contains("p1")))
                score += 20;
            else if (labelNames.Any(l => l.Contains("high") || l.Contains("important") || l.Contains("p2")))
                score += 10;

            // No assignee penalty (10 points)
            if (issue.AssigneeLogins.Length == 0)
                score += 10;

            // Milestone deadline proximity. Overdue keeps growing past 10 so
            // a 30-day-overdue milestone doesn't tie with a same-day-overdue one.
            if (issue.Milestone?.DueOn is not null)
            {
                var daysUntilDue = (issue.Milestone.DueOn.Value - now).TotalDays;
                if (daysUntilDue <= 0)
                {
                    var daysOverdue = -daysUntilDue;
                    score += 10 + Math.Min(daysOverdue / 7, 10); // +1 per week overdue, capped at +10
                }
                else if (daysUntilDue <= 7) score += 7;
                else if (daysUntilDue <= 14) score += 4;
            }

            scores.Add(new PriorityScoreDto(issue.Id, issue.Title, Math.Round(score, 1)));
        }

        return scores.OrderByDescending(s => s.Score).ToList();
    }

    public async Task<IReadOnlyList<AnomalyAlertDto>> DetectAnomaliesAsync(Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<Guid>? repositoryIds = null, CancellationToken cancellationToken = default)
    {
        var allowedRepositoryIds = repositoryIds?
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToHashSet() ?? [];

        var repos = await repositories.ListByTenantAsync(tenantId, cancellationToken);
        if (allowedRepositoryIds.Count > 0)
        {
            repos = repos.Where(repo => allowedRepositoryIds.Contains(repo.Id)).ToList();
        }

        var repoIds = repos.Select(r => r.Id).ToArray();
        if (repoIds.Length == 0) return [];

        var allIssues = await issues.ListByRepositoryIdsAsync(repoIds, cancellationToken);
        var alerts = new List<AnomalyAlertDto>();
        var now = DateTimeOffset.UtcNow;

        // Group issues by creation week to detect spikes
        var issuesByWeek = allIssues
            .Where(i => i.CreatedAt >= new DateTimeOffset(from, TimeSpan.Zero) && i.CreatedAt <= new DateTimeOffset(to, TimeSpan.Zero))
            .GroupBy(i => i.CreatedAt.Date.AddDays(-(int)i.CreatedAt.DayOfWeek))
            .Select(g => new { Week = g.Key, Count = g.Count() })
            .OrderBy(g => g.Week)
            .ToList();

        if (issuesByWeek.Count >= 4)
        {
            var counts = issuesByWeek.Select(w => (double)w.Count).ToList();
            var mean = counts.Average();
            var stdDev = Math.Sqrt(counts.Average(c => Math.Pow(c - mean, 2)));

            if (stdDev > 0)
            {
                foreach (var week in issuesByWeek)
                {
                    var zScore = (week.Count - mean) / stdDev;
                    if (zScore > 2.0)
                    {
                        alerts.Add(new AnomalyAlertDto(
                            "issue_spike",
                            $"Unusual spike: {week.Count} issues opened in week of {week.Week:yyyy-MM-dd} (avg: {mean:F0}, z-score: {zScore:F1})",
                            now));
                    }
                }
            }
            else if (mean > 0)
            {
                // Flat baseline (every week identical). z-score is undefined,
                // but a sudden 50% increase over the mean is still an anomaly
                // worth surfacing — fall back to absolute-threshold detection.
                foreach (var week in issuesByWeek)
                {
                    if (week.Count >= mean * 1.5)
                    {
                        alerts.Add(new AnomalyAlertDto(
                            "issue_spike",
                            $"Spike against flat baseline: {week.Count} issues opened in week of {week.Week:yyyy-MM-dd} (baseline avg: {mean:F0})",
                            now));
                    }
                }
            }
        }

        // Detect stale repos (no activity in last 30 days)
        foreach (var repo in repos)
        {
            var repoIssues = allIssues.Where(i => i.RepositoryId == repo.Id).ToList();
            if (repoIssues.Count > 0)
            {
                var lastActivity = repoIssues.Max(i => i.UpdatedAt);
                if ((now - lastActivity).TotalDays > 30)
                {
                    alerts.Add(new AnomalyAlertDto(
                        "stale_repo",
                        $"Repository '{repo.FullName}' has had no issue activity for {(int)(now - lastActivity).TotalDays} days",
                        now));
                }
            }
        }

        // Detect high bug ratio
        foreach (var repo in repos)
        {
            var repoIssues = allIssues.Where(i => i.RepositoryId == repo.Id && !i.IsPullRequest).ToList();
            if (repoIssues.Count >= 10)
            {
                var bugCount = repoIssues.Count(i => i.Labels.Any(l => l.Name.Contains("bug", StringComparison.OrdinalIgnoreCase)));
                var ratio = (double)bugCount / repoIssues.Count;
                if (ratio > 0.5)
                {
                    alerts.Add(new AnomalyAlertDto(
                        "high_bug_ratio",
                        $"Repository '{repo.FullName}' has {ratio:P0} bug ratio ({bugCount}/{repoIssues.Count} issues are bugs)",
                        now));
                }
            }
        }

        return alerts.OrderByDescending(a => a.DetectedAt).ToList();
    }

    public async Task<CompletionPredictionDto> PredictCompletionAsync(Guid milestoneId, CancellationToken cancellationToken = default)
    {
        // Since we don't have a milestone repository easily accessible, return a reasonable estimate
        // A full implementation would look at historical close rate
        return await Task.FromResult(new CompletionPredictionDto(milestoneId, DateTimeOffset.UtcNow.AddDays(14), 0.5));
    }

    public async Task<IReadOnlyList<LabelSuggestionDto>> SuggestLabelsAsync(string issueTitle, string issueBody, CancellationToken cancellationToken = default)
    {
        var text = $"{issueTitle} {issueBody}".ToLowerInvariant();
        var suggestions = new List<LabelSuggestionDto>();

        // Keyword-based label suggestions
        var rules = new Dictionary<string, string[]>
        {
            ["bug"] = ["bug", "error", "crash", "fix", "broken", "fault", "defect", "exception", "fail", "issue"],
            ["enhancement"] = ["feature", "enhance", "improve", "add", "new", "request", "wish"],
            ["documentation"] = ["doc", "readme", "wiki", "guide", "tutorial", "comment"],
            ["performance"] = ["slow", "perf", "speed", "latency", "optimize", "memory", "cpu"],
            ["security"] = ["security", "vulnerability", "cve", "auth", "xss", "injection", "exploit"],
            ["ui"] = ["ui", "ux", "design", "layout", "css", "style", "responsive", "theme"],
            ["infrastructure"] = ["ci", "cd", "deploy", "docker", "k8s", "pipeline", "devops", "infra"],
            ["testing"] = ["test", "spec", "coverage", "unit", "integration", "e2e"],
        };

        foreach (var (label, keywords) in rules)
        {
            var matchCount = keywords.Count(k => text.Contains(k));
            if (matchCount > 0)
            {
                var confidence = Math.Min(matchCount * 0.25, 0.95);
                suggestions.Add(new LabelSuggestionDto(label, Math.Round(confidence, 2)));
            }
        }

        return await Task.FromResult<IReadOnlyList<LabelSuggestionDto>>(
            suggestions.OrderByDescending(s => s.Confidence).Take(5).ToList());
    }
}
