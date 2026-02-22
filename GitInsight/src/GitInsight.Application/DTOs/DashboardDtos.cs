namespace GitInsight.Application.DTOs;

public sealed record CreateDashboardRequest(string Name, string? Description);
public sealed record DashboardSummaryDto(Guid Id, string Name, string? Description, DateTimeOffset UpdatedAt);
public sealed record DashboardFolderDto(Guid Id, string Name, string FolderType, int SortOrder, IReadOnlyList<DashboardFolderDto> Children);
public sealed record DashboardDto(Guid Id, string Name, string? Description, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, IReadOnlyList<DashboardFolderDto> Folders);
public sealed record FolderRuleSetDto(string[] GroupBy, string[] NestingOrder, string[] ExcludeLabels, int MaxDepth);
public sealed record AddFolderRequest(Guid? ParentFolderId, string Name, string FolderType, string? FilterField, string? FilterOperator, string? FilterValue);
public sealed record MoveFolderRequest(Guid NewParentFolderId);
