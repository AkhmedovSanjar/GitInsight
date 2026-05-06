using GitInsight.Application.DTOs;

namespace GitInsight.Application.Interfaces;

public interface ICycleService
{
    Task<IReadOnlyList<CycleDto>> ListAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<CycleDto?> GetCurrentAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<CycleDto> CreateAsync(Guid tenantId, CreateCycleRequest request, CancellationToken cancellationToken = default);
    Task<CycleDto?> UpdateAsync(Guid tenantId, Guid cycleId, UpdateCycleRequest request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid tenantId, Guid cycleId, CancellationToken cancellationToken = default);
}
