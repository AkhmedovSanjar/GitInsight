using GitInsight.Domain.Entities;
using GitInsight.Domain.Enums;

namespace GitInsight.Application.Services;

internal static class IssueWorkItemFilter
{
    public static List<Issue> ApplyIssueTypeFilter(IReadOnlyList<Issue> source, string issueType, IssueClassificationSettings settings)
        => NormalizeIssueType(issueType) switch
        {
            "open" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Open).ToList(),
            "closed" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Closed).ToList(),
            "pullrequest" => source.Where(x => x.IsPullRequest).ToList(),
            "bug" => source.Where(x => !x.IsPullRequest && IsBug(x, settings)).ToList(),
            "openbug" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Open && IsBug(x, settings)).ToList(),
            "closedbug" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Closed && IsBug(x, settings)).ToList(),
            "task" => source.Where(x => !x.IsPullRequest && IsTask(x, settings)).ToList(),
            "opentask" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Open && IsTask(x, settings)).ToList(),
            "closedtask" => source.Where(x => !x.IsPullRequest && x.State == IssueState.Closed && IsTask(x, settings)).ToList(),
            _ => source.Where(x => !x.IsPullRequest).ToList(),
        };

    public static bool IsBug(Issue issue, IssueClassificationSettings settings)
        => IssueClassifier.ClassifyType(issue, settings) == IssueClassifier.TypeBug;

    public static bool IsTask(Issue issue, IssueClassificationSettings settings)
        => IssueClassifier.ClassifyType(issue, settings) == IssueClassifier.TypeTask;

    private static string NormalizeIssueType(string? issueType)
        => string.IsNullOrWhiteSpace(issueType) ? "all" : issueType.Trim().ToLowerInvariant();
}
