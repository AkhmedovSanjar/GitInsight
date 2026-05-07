namespace GitInsight.Application.DTOs;

public sealed record DeliveryPeriodDto(
    DateTimeOffset Start,
    DateTimeOffset End,
    string Label,
    Guid? CycleId);

public sealed record DeliveryCardsDto(
    int TasksOpen,
    int TasksClosed,
    int TasksTotal,
    int BugsOpen,
    int BugsClosed,
    int BugsTotal);

public sealed record DeliveryRepoBreakdownDto(
    Guid RepositoryId,
    string RepositoryFullName,
    int TasksOpen,
    int TasksClosed,
    int BugsOpen,
    int BugsClosed);

public sealed record DeliveryTeamBreakdownDto(
    Guid? TeamId,
    string TeamName,
    string ColorHex,
    int TasksOpen,
    int TasksClosed,
    int BugsOpen,
    int BugsClosed);

public sealed record DeliveryPriorityBreakdownDto(
    string Priority,
    int TasksOpen,
    int TasksClosed,
    int BugsOpen,
    int BugsClosed);

public sealed record DeliveryTrendPointDto(
    DateTimeOffset WeekStart,
    int Opened,
    int Closed);

public sealed record BucketCountsDto(
    int Days7,
    int Days14,
    int Days28,
    int Days42,
    int Days56);

public sealed record AgingBucketsDto(
    int Days7,
    int Days14,
    int Days28,
    int Days42,
    int Days56,
    int TotalOpen);

public sealed record DeliveryCardBucketsDto(
    BucketCountsDto TasksOpen,
    BucketCountsDto TasksClosed,
    BucketCountsDto TasksTotal,
    BucketCountsDto BugsOpen,
    BucketCountsDto BugsClosed,
    BucketCountsDto BugsTotal);

public sealed record DeliveryMetricsDto(
    DeliveryPeriodDto Period,
    DeliveryCardsDto Cards,
    DeliveryCardBucketsDto CardBuckets,
    IReadOnlyList<DeliveryRepoBreakdownDto> ByRepo,
    IReadOnlyList<DeliveryTeamBreakdownDto> ByTeam,
    IReadOnlyList<DeliveryPriorityBreakdownDto> ByPriority,
    IReadOnlyList<DeliveryTrendPointDto> Trend,
    AgingBucketsDto Aging);

public sealed record CycleDto(
    Guid Id,
    string Name,
    string CycleKey,
    DateTime FeatureStartUtc,
    DateTime FeatureEndUtc,
    DateTime CooldownEndUtc,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record CreateCycleRequest(
    string Name,
    string? CycleKey,
    DateTime FeatureStartUtc,
    DateTime FeatureEndUtc,
    DateTime CooldownEndUtc);

public sealed record UpdateCycleRequest(
    string Name,
    string? CycleKey,
    DateTime FeatureStartUtc,
    DateTime FeatureEndUtc,
    DateTime CooldownEndUtc);

public sealed record TeamDto(
    Guid Id,
    string Name,
    string ColorHex,
    int SortOrder,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record CreateTeamRequest(string Name, string? ColorHex);
public sealed record UpdateTeamRequest(string Name, string? ColorHex, int? SortOrder);

public sealed record TeamMembershipDto(string GitHubLogin);
public sealed record ReplaceTeamMembershipsRequest(string[] GitHubLogins);

public sealed record IssueClassificationSettingsDto(
    string[] BugLabels,
    string[] TaskLabels,
    string[] FeatureLabels,
    bool BugFallbackEnabled,
    string[] BugFallbackKeywords,
    string PriorityP0Label,
    string PriorityP1Label,
    string PriorityP2Label,
    DateTimeOffset UpdatedAt);

public sealed record UpdateIssueClassificationSettingsRequest(
    string[] BugLabels,
    string[] TaskLabels,
    string[] FeatureLabels,
    bool BugFallbackEnabled,
    string[] BugFallbackKeywords,
    string PriorityP0Label,
    string PriorityP1Label,
    string PriorityP2Label);

public sealed record OrganizationScopeDto(
    string[] SelectedOrganizations,
    DateTimeOffset UpdatedAt);

public sealed record UpdateOrganizationScopeRequest(string[] SelectedOrganizations);
