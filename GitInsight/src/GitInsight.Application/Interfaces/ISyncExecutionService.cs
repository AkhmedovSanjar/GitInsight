namespace GitInsight.Application.Interfaces;

public interface ISyncExecutionService
{
    Task ExecuteJobAsync(Guid tenantId, Guid jobId, CancellationToken cancellationToken = default);
}
