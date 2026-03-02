namespace GitInsight.Application.DTOs;

public sealed record VelocityDataPoint(DateTime Date, int IssuesClosed, int IssuesOpened);
public sealed record CommitProgressDataPoint(DateTime Date, int Commits, int LinesAdded);
public sealed record BugDensityDto(string RepositoryName, int BugCount, int TotalCount, double Ratio);
public sealed record CycleTimeDto(string RepositoryName, double AverageDays, double MedianDays, double P90Days);
public sealed record WorkloadDto(string Assignee, int OpenIssues, int ClosedIssues);
public sealed record HealthScoreDto(double Score, IReadOnlyDictionary<string, double> Components);
