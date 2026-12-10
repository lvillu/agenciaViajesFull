using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Shared;

namespace agenciaViajes.Application.Domain.Repositories
{
    public interface IPaymentRepository
    {
        Task<PagedResult<Payment>> GetPageAsync(
            int? saleId,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default);
        Task<Dictionary<int, int>> GetFirstFolioBySaleIdsAsync(
            IReadOnlyCollection<int> saleIds,
            CancellationToken cancellationToken = default);
        Task<Payment?> GetByIdAsync(int id, CancellationToken cancellationToken = default);
        Task<Payment> CreateAsync(Payment payment, CancellationToken cancellationToken = default);
        Task<Payment> UpdateAsync(Payment payment, CancellationToken cancellationToken = default);
        Task<bool> DeleteAsync(int id, CancellationToken cancellationToken = default);
        Task<decimal> GetTotalBySaleIdAsync(int saleId, CancellationToken cancellationToken = default);
        Task<int> GetNextFolioNumberAsync(Guid accountId, int folioStart, CancellationToken cancellationToken = default);
        Task<int> GetAccountFolioStartAsync(Guid accountId, CancellationToken cancellationToken = default);
    }
}
