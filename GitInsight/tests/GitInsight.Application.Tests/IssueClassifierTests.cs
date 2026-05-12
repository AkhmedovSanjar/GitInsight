using FluentAssertions;
using GitInsight.Application.Services;
using GitInsight.Domain.Entities;

namespace GitInsight.Application.Tests;

public sealed class IssueClassifierTests
{
    [Fact]
    public void ClassifyType_PrefersFeatureOverBugAndTask()
    {
        var settings = NewSettings();
        var issue = NewIssue("type:feature", "type:bug", "type:task");

        IssueClassifier.ClassifyType(issue, settings).Should().Be("feature");
    }

    [Fact]
    public void ClassifyType_BugBeforeTaskWhenBothPresent()
    {
        var settings = NewSettings();
        var issue = NewIssue("type:bug", "type:task");

        IssueClassifier.ClassifyType(issue, settings).Should().Be("bug");
    }

    [Fact]
    public void ClassifyType_FallbackHeuristicMarksRegressionAsBug()
    {
        var settings = NewSettings();
        var issue = NewIssue("regression");

        IssueClassifier.ClassifyType(issue, settings).Should().Be("bug");
    }

    [Fact]
    public void ClassifyType_FallbackHeuristicCanBeDisabled()
    {
        var settings = NewSettings();
        settings.BugFallbackEnabled = false;
        var issue = NewIssue("regression");

        // With fallback off and no other matching label, the issue defaults to task.
        IssueClassifier.ClassifyType(issue, settings).Should().Be("task");
    }

    [Fact]
    public void ClassifyType_LabelMatchingIsCaseInsensitive()
    {
        var settings = NewSettings();
        var issue = NewIssue("Type:Bug");

        IssueClassifier.ClassifyType(issue, settings).Should().Be("bug");
    }

    [Fact]
    public void ClassifyType_NoMatchingLabelsDefaultsToTask()
    {
        var settings = NewSettings();
        var issue = NewIssue("documentation");

        IssueClassifier.ClassifyType(issue, settings).Should().Be("task");
    }

    [Fact]
    public void ClassifyType_DefaultSettingsRecognizePlainBugAndTaskLabels()
    {
        IssueClassifier.ClassifyType(NewIssue("bug"), new IssueClassificationSettings()).Should().Be("bug");
        IssueClassifier.ClassifyType(NewIssue("task"), new IssueClassificationSettings()).Should().Be("task");
    }

    [Fact]
    public void ClassifyType_PrefersNativeGitHubIssueTypeOverConflictingLabels()
    {
        var settings = NewSettings();
        var issue = NewIssue("type:task");
        issue.GitHubIssueType = "Bug";

        IssueClassifier.ClassifyType(issue, settings).Should().Be("bug");
    }

    [Fact]
    public void ClassifyType_FallsBackToLabelsWhenNativeGitHubIssueTypeMissing()
    {
        var settings = NewSettings();
        var issue = NewIssue("type:bug");
        issue.GitHubIssueType = null;

        IssueClassifier.ClassifyType(issue, settings).Should().Be("bug");
    }

    [Fact]
    public void ApplyIssueTypeFilter_UsesConfiguredLabelsInsteadOfTitleHeuristics()
    {
        var settings = NewSettings();
        settings.BugLabels = ["defect"];
        settings.TaskLabels = ["work-item"];

        var defect = NewIssue("defect");
        defect.Title = "Checkout problem";
        var titleOnlyBug = NewIssue("documentation");
        titleOnlyBug.Title = "Bug bash notes";
        var task = NewIssue("work-item");

        var bugs = IssueWorkItemFilter.ApplyIssueTypeFilter([defect, titleOnlyBug, task], "Bug", settings);

        bugs.Should().ContainSingle();
        bugs[0].Should().BeSameAs(defect);
    }

    [Fact]
    public void ClassifyPriority_PicksP0FromLabel()
    {
        var settings = NewSettings();
        var issue = NewIssue("p0", "type:bug");

        IssueClassifier.ClassifyPriority(issue, settings).Should().Be("P0");
    }

    [Fact]
    public void ClassifyPriority_DefaultsToUnsetWhenAbsent()
    {
        var settings = NewSettings();
        var issue = NewIssue("type:bug");

        IssueClassifier.ClassifyPriority(issue, settings).Should().Be("unset");
    }

    [Theory]
    [InlineData(true, true)]
    [InlineData(true, false)]
    [InlineData(false, true)]
    [InlineData(false, false)]
    public void IsClosedInPeriod_BoundaryInclusive(bool startBoundary, bool endBoundary)
    {
        var start = DateTimeOffset.UtcNow.AddDays(-7);
        var end = DateTimeOffset.UtcNow;
        var closed = startBoundary ? start : (endBoundary ? end : start.AddHours(1));

        var issue = NewIssue("type:bug");
        issue.ClosedAt = closed;

        IssueClassifier.IsClosedInPeriod(issue, start, end).Should().BeTrue();
    }

    [Fact]
    public void IsOpenAtPeriodEnd_TrueWhenCreatedBeforeAndStillOpen()
    {
        var end = DateTimeOffset.UtcNow;
        var issue = NewIssue("type:task");
        issue.CreatedAt = end.AddDays(-3);
        issue.ClosedAt = null;

        IssueClassifier.IsOpenAtPeriodEnd(issue, end).Should().BeTrue();
    }

    [Fact]
    public void IsOpenAtPeriodEnd_FalseWhenClosedBeforeEnd()
    {
        var end = DateTimeOffset.UtcNow;
        var issue = NewIssue("type:task");
        issue.CreatedAt = end.AddDays(-10);
        issue.ClosedAt = end.AddDays(-1);

        IssueClassifier.IsOpenAtPeriodEnd(issue, end).Should().BeFalse();
    }

    [Fact]
    public void IsOpenAtPeriodEnd_TrueWhenClosedAfterEnd()
    {
        var end = DateTimeOffset.UtcNow;
        var issue = NewIssue("type:task");
        issue.CreatedAt = end.AddDays(-10);
        issue.ClosedAt = end.AddDays(2);

        IssueClassifier.IsOpenAtPeriodEnd(issue, end).Should().BeTrue();
    }

    [Fact]
    public void PrimaryAssignee_NormalizesAndLowercases()
    {
        var issue = NewIssue("type:task");
        issue.AssigneeLogins = ["@SomeUser"];

        IssueClassifier.PrimaryAssignee(issue).Should().Be("someuser");
    }

    [Fact]
    public void PrimaryAssignee_NullWhenNoAssignee()
    {
        var issue = NewIssue("type:task");
        issue.AssigneeLogins = [];

        IssueClassifier.PrimaryAssignee(issue).Should().BeNull();
    }

    private static IssueClassificationSettings NewSettings() => new()
    {
        Id = Guid.NewGuid(),
        TenantId = Guid.NewGuid(),
        BugLabels = ["type:bug"],
        TaskLabels = ["type:task"],
        FeatureLabels = ["type:feature"],
        BugFallbackEnabled = true,
        BugFallbackKeywords = ["regression", "customer-reported", "error-log"],
        PriorityP0Label = "p0",
        PriorityP1Label = "p1",
        PriorityP2Label = "p2",
    };

    private static Issue NewIssue(params string[] labelNames)
    {
        var labels = labelNames.Select(name => new Label
        {
            Id = Guid.NewGuid(),
            Name = name,
            Color = "888888",
            RepositoryId = Guid.NewGuid(),
        }).ToList();

        return new Issue
        {
            Id = Guid.NewGuid(),
            RepositoryId = Guid.NewGuid(),
            Title = "Sample",
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-1),
            UpdatedAt = DateTimeOffset.UtcNow,
            Labels = labels,
        };
    }
}
