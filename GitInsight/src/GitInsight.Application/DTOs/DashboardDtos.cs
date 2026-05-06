namespace GitInsight.Application.DTOs;

public sealed record CreateDashboardRequest(
    Guid? SubDashboardId,
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    Guid[]? LabelIds,
    bool ShowContributors,
    Guid[]? RepositoryIds,
    Guid[]? ProjectIds,
    string? IssueMetricKey,
    string? IssueMetricDisplayMode);

public sealed record UpdateDashboardRequest(
    Guid? SubDashboardId,
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    Guid[]? LabelIds,
    bool ShowContributors,
    Guid[]? RepositoryIds,
    Guid[]? ProjectIds,
    string? IssueMetricKey,
    string? IssueMetricDisplayMode);

public sealed record DashboardSummaryDto(
    Guid Id,
    Guid SubDashboardId,
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    string IssueMetricKey,
    string IssueMetricDisplayMode,
    int LabelCount,
    bool ShowContributors,
    int RepositoryCount,
    int ProjectCount,
    DateTimeOffset UpdatedAt);

public sealed record DashboardFolderDto(Guid Id, string Name, string FolderType, int SortOrder, IReadOnlyList<DashboardFolderDto> Children);
public sealed record DashboardDto(
    Guid Id,
    Guid SubDashboardId,
    string Name,
    string? Description,
    string DashboardType,
    string ChartType,
    string IssueType,
    string LabelFilterMode,
    string IssueMetricKey,
    string IssueMetricDisplayMode,
    Guid[] LabelIds,
    bool ShowContributors,
    Guid[] RepositoryIds,
    Guid[] ProjectIds,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<DashboardFolderDto> Folders);

public sealed record CreateSubDashboardRequest(string Name);
public sealed record UpdateSubDashboardRequest(string Name);
public sealed record ReorderSubDashboardsRequest(Guid[] OrderedIds);
public sealed record SubDashboardDto(
    Guid Id,
    string Name,
    int SortOrder,
    bool IsSystemDefault,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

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
public sealed record IssueMetricPointDto(DateTime Date, int Count);
public sealed record DashboardDynamicMetricsDto(
    Guid DashboardId,
    int RepositoryCount,
    int ProjectCount,
    DashboardIssueCountsDto IssueCounts,
    IReadOnlyList<DashboardIssueMatrixPeriodDto> IssueMatrix,
    IReadOnlyList<ContributorIssueCountDto> Contributors,
    IReadOnlyList<VelocityDataPoint> Velocity,
    IReadOnlyList<LabelIssueCountDto> LabelBreakdown,
    IReadOnlyList<CommitProgressDataPoint> CommitProgress,
    IReadOnlyList<IssueMetricPointDto> IssueMetricSeries);

public sealed record FolderRuleSetDto(string[] GroupBy, string[] NestingOrder, string[] ExcludeLabels, int MaxDepth);
public sealed record AddFolderRequest(Guid? ParentFolderId, string Name, string FolderType, string? FilterField, string? FilterOperator, string? FilterValue);
public sealed record MoveFolderRequest(Guid NewParentFolderId);
