using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;

namespace GitInsight.Application.Services;

internal static class IssueWorkItemFilter
{
    private static readonly string[] TaskSignals = ["task", "tasks", "todo", "to do", "to-do", "chore", "chores"];

    public static List<Issue> ApplyIssueTypeFilter(IReadOnlyList<Issue> source, string issueType)
        => NormalizeIssueType(issueType) switch
        {
            "open" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Open).ToList(),
            "closed" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Closed).ToList(),
            "pullrequest" => source.Where(x => x.IsPullRequest).ToList(),
            "bug" => source.Where(x => !x.IsPullRequest && IsBugLikeIssue(x)).ToList(),
            "openbug" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Open && IsBugLikeIssue(x)).ToList(),
            "closedbug" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Closed && IsBugLikeIssue(x)).ToList(),
            "task" => source.Where(x => !x.IsPullRequest && IsTaskLikeIssue(x)).ToList(),
            "opentask" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Open && IsTaskLikeIssue(x)).ToList(),
            "closedtask" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Closed && IsTaskLikeIssue(x)).ToList(),
            _ => source.Where(x => !x.IsPullRequest).ToList(),
        };

    public static bool IsBugLikeIssue(Issue issue)
    {
        var inTitle = Contains(issue.Title, "bug");
        var inBody = Contains(issue.Body, "bug");
        var inLabels = issue.Labels.Any(x => Contains(x.Name, "bug"));
        return inTitle || inBody || inLabels;
    }

    public static bool IsTaskLikeIssue(Issue issue)
    {
        var inLabels = issue.Labels.Any(x => ContainsAny(x.Name, TaskSignals));
        var inTitle = ContainsAny(issue.Title, TaskSignals);
        var inBody = ContainsAny(issue.Body, TaskSignals);
        return inLabels || inTitle || inBody;
    }

    private static string NormalizeIssueType(string? issueType)
        => string.IsNullOrWhiteSpace(issueType) ? "all" : issueType.Trim().ToLowerInvariant();

    private static bool ContainsAny(string? value, IReadOnlyList<string> signals)
        => !string.IsNullOrWhiteSpace(value) && signals.Any(signal => value.Contains(signal, StringComparison.OrdinalIgnoreCase));

    private static bool Contains(string? value, string signal)
        => !string.IsNullOrWhiteSpace(value) && value.Contains(signal, StringComparison.OrdinalIgnoreCase);
}
