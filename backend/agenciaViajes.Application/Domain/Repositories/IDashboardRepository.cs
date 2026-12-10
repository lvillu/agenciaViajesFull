using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Shared;

namespace agenciaViajes.Application.Domain.Repositories
{
    public interface IDashboardRepository
    {
        // Cards
        Task<decimal> GetEstimatedProfitCurrentMonthAsync(CancellationToken cancellationToken = default);
        Task<int> GetPendingSettlementSalesCurrentMonthCountAsync(CancellationToken cancellationToken = default);
        Task<PagedResult<Sale>> GetPendingSettlementSalesCurrentMonthAsync(
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default);
        Task<int> GetNearCancellationSalesCountAsync(
            int daysBeforeCancellation = 5,
            CancellationToken cancellationToken = default);
        Task<PagedResult<Sale>> GetNearCancellationSalesAsync(
            int daysBeforeCancellation,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default);

        // Charts
        Task<List<Sale>> GetSalesLast12MonthsAsync(CancellationToken cancellationToken = default);
    }
}
