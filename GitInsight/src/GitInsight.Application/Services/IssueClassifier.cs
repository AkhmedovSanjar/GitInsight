using GitInsight.Domain.Entities;

namespace GitInsight.Application.Services;

public static class IssueClassifier
{
    public const string TypeFeature = "feature";
    public const string TypeBug = "bug";
    public const string TypeTask = "task";
    public const string TypeOther = "other";

    public const string PriorityP0 = "P0";
    public const string PriorityP1 = "P1";
    public const string PriorityP2 = "P2";
    public const string PriorityUnset = "unset";

    public static string ClassifyType(Issue issue, IssueClassificationSettings settings)
    {
        var nativeType = NormalizeNativeIssueType(issue.GitHubIssueType);
        if (nativeType is not null)
        {
            return nativeType;
        }

        var labelNames = NormalizeLabels(issue);

        if (HasAny(labelNames, settings.FeatureLabels))
        {
            return TypeFeature;
        }

        if (HasAny(labelNames, settings.BugLabels))
        {
            return TypeBug;
        }

        if (settings.BugFallbackEnabled && HasAny(labelNames, settings.BugFallbackKeywords))
        {
            return TypeBug;
        }

        if (HasAny(labelNames, settings.TaskLabels))
        {
            return TypeTask;
        }

        // Default any non-feature, non-bug issue to task so unlabeled work doesn't disappear from delivery cards.
        return TypeTask;
    }

    public static string ClassifyPriority(Issue issue, IssueClassificationSettings settings)
    {
        var labelNames = NormalizeLabels(issue);

        if (HasLabel(labelNames, settings.PriorityP0Label)) return PriorityP0;
        if (HasLabel(labelNames, settings.PriorityP1Label)) return PriorityP1;
        if (HasLabel(labelNames, settings.PriorityP2Label)) return PriorityP2;

        return PriorityUnset;
    }

    public static string? PrimaryAssignee(Issue issue)
    {
        if (issue.AssigneeLogins.Length > 0)
        {
            var login = issue.AssigneeLogins[0]?.Trim().TrimStart('@').ToLowerInvariant();
            return string.IsNullOrEmpty(login) ? null : login;
        }

        return null;
    }

    public static bool IsClosedInPeriod(Issue issue, DateTimeOffset start, DateTimeOffset end)
        => issue.ClosedAt is { } closed && closed >= start && closed <= end;

    public static bool IsOpenAtPeriodEnd(Issue issue, DateTimeOffset end)
        => issue.CreatedAt <= end && (issue.ClosedAt is null || issue.ClosedAt > end);

    private static HashSet<string> NormalizeLabels(Issue issue)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var label in issue.Labels)
        {
            if (!string.IsNullOrWhiteSpace(label.Name))
            {
                set.Add(label.Name.Trim().ToLowerInvariant());
            }
        }
        return set;
    }

    private static bool HasAny(HashSet<string> labels, string[] candidates)
    {
        if (candidates is null || candidates.Length == 0) return false;
        foreach (var candidate in candidates)
        {
            if (!string.IsNullOrWhiteSpace(candidate) && labels.Contains(candidate.Trim().ToLowerInvariant()))
            {
                return true;
            }
        }
        return false;
    }

    private static bool HasLabel(HashSet<string> labels, string candidate)
        => !string.IsNullOrWhiteSpace(candidate) && labels.Contains(candidate.Trim().ToLowerInvariant());

    private static string? NormalizeNativeIssueType(string? gitHubIssueType)
    {
        if (string.IsNullOrWhiteSpace(gitHubIssueType))
        {
            return null;
        }

        return gitHubIssueType.Trim().ToLowerInvariant() switch
        {
            "bug" => TypeBug,
            "task" => TypeTask,
            "feature" => TypeFeature,
            _ => null
        };
    }
}
