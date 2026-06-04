namespace GitInsight.Application.DTOs;

public sealed record CycleSummaryDto(
    Guid Id,
    string Name,
    string CycleKey,
    DateTime FeatureStartUtc,
    DateTime FeatureEndUtc,
    DateTime CooldownEndUtc);

public sealed record BurnupDayDto(
    int DayIndex,
    DateTimeOffset Date,
    int ScopeCumulative,
    int ClosedCumulative);

public sealed record CycleBurnupDto(
    IReadOnlyList<BurnupDayDto> Days,
    int CooldownStartDayIndex);

public sealed record BugsIncomingPointDto(
    int WeekIndex,
    DateTimeOffset WeekStartUtc,
    int BugsCreated);

public sealed record MultiCycleBugPointDto(
    Guid CycleId,
    string CycleName,
    int BugsOpened,
    int BugsClosed);

public sealed record TasksVsBugsRatioPointDto(
    Guid CycleId,
    string CycleName,
    int TasksClosed,
    int BugsClosed);

public sealed record CycleRepoBreakdownDto(
    Guid RepositoryId,
    string RepositoryFullName,
    int TasksOpen,
    int TasksClosed,
    int BugsOpen,
    int BugsClosed);

public sealed record CycleTypeSummaryDto(
    int TasksTotal,
    int BugsTotal,
    int OpenAtEndTasks,
    int OpenAtEndBugs);

public sealed record CycleInsightsDto(
    CycleSummaryDto Cycle,
    CycleBurnupDto Burnup,
    IReadOnlyList<BugsIncomingPointDto> BugsIncoming,
    IReadOnlyList<MultiCycleBugPointDto> BugTrend,
    IReadOnlyList<DeliveryTrendPointDto> Flow,
    IReadOnlyList<TasksVsBugsRatioPointDto> Ratio,
    IReadOnlyList<CycleRepoBreakdownDto> ByRepoFeature,
    IReadOnlyList<CycleRepoBreakdownDto> ByRepoCooldown,
    IReadOnlyList<CycleRepoBreakdownDto> ByRepo,
    CycleTypeSummaryDto Type,
    DateTimeOffset AsOfUtc);
