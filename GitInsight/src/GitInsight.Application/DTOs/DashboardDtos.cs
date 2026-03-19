namespace GitInsight.Application.DTOs;

public sealed record CreateDashboardRequest(
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    Guid[]? LabelIds,
    bool ShowContributors,
    Guid[]? RepositoryIds,
    Guid[]? ProjectIds);

public sealed record UpdateDashboardRequest(
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    Guid[]? LabelIds,
    bool ShowContributors,
    Guid[]? RepositoryIds,
    Guid[]? ProjectIds);

public sealed record DashboardSummaryDto(
    Guid Id,
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    int LabelCount,
    bool ShowContributors,
    int RepositoryCount,
    int ProjectCount,
    DateTimeOffset UpdatedAt);

public sealed record DashboardFolderDto(Guid Id, string Name, string FolderType, int SortOrder, IReadOnlyList<DashboardFolderDto> Children);
public sealed record DashboardDto(
    Guid Id,
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    Guid[] LabelIds,
    bool ShowContributors,
    Guid[] RepositoryIds,
    Guid[] ProjectIds,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<DashboardFolderDto> Folders);

public sealed record DashboardIssueCountsDto(int Total, int Open, int Closed, int PullRequests);
public sealed record DashboardIssueMatrixPeriodDto(
    string PeriodKey,
    string PeriodLabel,
    int BugOpenCount,
    int BugClosedCount,
    int TaskOpenCount,
    int TaskClosedCount,
    int OpenTotal,
    int ClosedTotal,
    double BugOpenPercentage,
    double TaskOpenPercentage,
    double BugClosedPercentage,
    double TaskClosedPercentage);
public sealed record ContributorIssueCountDto(string Login, int OpenIssues, int ClosedIssues, int TotalIssues);
public sealed record LabelIssueCountDto(string Name, int Count);
public sealed record LabelDto(Guid Id, string Name, string Color, string? Description, Guid RepositoryId);
public sealed record DashboardIssuesDto(Guid DashboardId, int Total, IReadOnlyList<IssueDto> Items);
public sealed record DashboardDynamicMetricsDto(
    Guid DashboardId,
    int RepositoryCount,
    int ProjectCount,
    DashboardIssueCountsDto IssueCounts,
    IReadOnlyList<DashboardIssueMatrixPeriodDto> IssueMatrix,
    IReadOnlyList<ContributorIssueCountDto> Contributors,
    IReadOnlyList<VelocityDataPoint> Velocity,
    IReadOnlyList<LabelIssueCountDto> LabelBreakdown,
    IReadOnlyList<CommitProgressDataPoint> CommitProgress);

public sealed record FolderRuleSetDto(string[] GroupBy, string[] NestingOrder, string[] ExcludeLabels, int MaxDepth);
public sealed record AddFolderRequest(Guid? ParentFolderId, string Name, string FolderType, string? FilterField, string? FilterOperator, string? FilterValue);
public sealed record MoveFolderRequest(Guid NewParentFolderId);
