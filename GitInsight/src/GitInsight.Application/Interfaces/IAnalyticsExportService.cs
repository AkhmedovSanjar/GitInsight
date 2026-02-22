namespace GitInsight.Application.Interfaces;

public interface IAnalyticsExportService
{
    Task<(byte[] Content, string ContentType, string FileName)> ExportRepositoryMetricsAsync(
        Guid repositoryId,
        DateTime from,
        DateTime to,
        string format,
        CancellationToken cancellationToken = default);
}
