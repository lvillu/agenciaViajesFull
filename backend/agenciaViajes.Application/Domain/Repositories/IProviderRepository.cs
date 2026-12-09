using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Shared;

namespace agenciaViajes.Application.Domain.Repositories
{
    public interface IProviderRepository
    {
        Task<PagedResult<Provider>> GetPageAsync(
            bool includeInactive,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default);
        Task<Provider?> GetByIdAsync(int id, CancellationToken cancellationToken = default);
        Task<Provider> CreateAsync(Provider provider, CancellationToken cancellationToken = default);
        Task<Provider> UpdateAsync(Provider provider, CancellationToken cancellationToken = default);
        Task<bool> DeleteAsync(int id, CancellationToken cancellationToken = default);
        Task<bool> ExistsByNameAsync(string name, int? excludeId = null, CancellationToken cancellationToken = default);
    }
}
