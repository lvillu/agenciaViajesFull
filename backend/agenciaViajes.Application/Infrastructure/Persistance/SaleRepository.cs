using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Infrastructure.Context;
using Microsoft.EntityFrameworkCore;

namespace agenciaViajes.Application.Infrastructure.Persistance
{
    public class SaleRepository : ISaleRepository
    {
        private readonly AppDbContext _context;
        private readonly IAccountService _accountService;

        public SaleRepository(AppDbContext context, IAccountService accountService)
        {
            _context = context;
            _accountService = accountService;
        }

        // Tenant actual resuelto desde el JWT (claim accountId).
        private Guid AccountId => _accountService.AccountId;

        public async Task<PagedResult<SaleListItem>> GetPageAsync(
            bool includeInactive,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default,
            SaleListFilters? filters = null)
        {
            var pagination = PaginationParameters.Normalize(page, pageSize);
            var sales = _context.Sales
                .AsNoTracking()
                .Where(s => s.AccountId == AccountId)
                .Include(s => s.Client)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider);
            var query = BuildListQuery(sales, includeInactive, searchTerm, filters, DateTime.UtcNow.Date);
            var totalCount = await query.CountAsync(cancellationToken);
            var items = await query
                .Skip(pagination.Offset)
                .Take(pagination.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<SaleListItem>(items, pagination.Page, pagination.PageSize, totalCount);
        }

        private static IOrderedQueryable<SaleListItem> BuildListQuery(
            IQueryable<Sale> query,
            bool includeInactive,
            string? searchTerm,
            SaleListFilters? filters,
            DateTime today)
        {

            if (!includeInactive)
            {
                query = query.Where(s => s.Active);
            }

            if (!string.IsNullOrWhiteSpace(searchTerm))
            {
                var pattern = $"%{searchTerm.Trim()}%";
                query = query.Where(s =>
                    s.Description != null && EF.Functions.ILike(s.Description, pattern)
                    || s.Client != null && (
                        EF.Functions.ILike(s.Client.Name, pattern)
                        || EF.Functions.ILike(s.Client.LastName, pattern))
                    || s.SaleProviders.Any(sp =>
                        sp.ReservationNumber != null && EF.Functions.ILike(sp.ReservationNumber, pattern)
                        || sp.Provider != null && EF.Functions.ILike(sp.Provider.Name, pattern)));
            }

            if (filters?.TravelDateFrom is { } from)
            {
                var start = from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
                query = query.Where(s => s.TravelDate >= start);
            }
            if (filters?.TravelDateTo is { } to && to < DateOnly.MaxValue)
            {
                var end = to.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
                query = query.Where(s => s.TravelDate < end);
            }
            if (filters?.ProviderId is { } providerId)
                query = query.Where(s => s.SaleProviders.Any(sp => sp.ProviderId == providerId));

            // UTC calendar days match the date boundaries used by the dashboard.
            var cancelledBefore = today.AddDays(15);
            var warningBefore = today.AddDays(20);
            var withTotals = query.Select(s => new
            {
                Sale = s,
                TotalPaid = s.Payments!.Sum(p => (decimal?)p.Amount) ?? 0m
            });
            var classified = withTotals.Select(x => new SaleListItem
            {
                Sale = x.Sale,
                TotalPaid = x.TotalPaid,
                DisplayStatus = x.TotalPaid >= x.Sale.TotalAmount ? SaleDisplayStatus.Paid
                    : x.Sale.TravelDate < cancelledBefore ? SaleDisplayStatus.Cancelled
                    : x.Sale.TravelDate < warningBefore ? SaleDisplayStatus.NearCancellation
                    : x.TotalPaid > 0 ? SaleDisplayStatus.Partial
                    : SaleDisplayStatus.Pending
            });
            if (filters?.Status is { } status)
                classified = classified.Where(item => item.DisplayStatus == status);

            return classified
                .OrderBy(item => item.DisplayStatus == SaleDisplayStatus.NearCancellation ? 0 : 1)
                .ThenBy(item => item.DisplayStatus == SaleDisplayStatus.NearCancellation ? (DateTime?)item.Sale.TravelDate : null)
                .ThenByDescending(item => item.Sale.TravelDate)
                .ThenByDescending(item => item.Sale.Id);
        }

        public async Task<Dictionary<int, decimal>> GetPaidTotalsBySaleIdsAsync(
            IReadOnlyCollection<int> saleIds,
            CancellationToken cancellationToken = default)
        {
            if (saleIds.Count == 0)
            {
                return new Dictionary<int, decimal>();
            }

            return await _context.Payments
                .AsNoTracking()
                .Where(payment => payment.AccountId == AccountId && saleIds.Contains(payment.SaleId))
                .GroupBy(payment => payment.SaleId)
                .Select(group => new { SaleId = group.Key, TotalPaid = group.Sum(payment => payment.Amount) })
                .ToDictionaryAsync(item => item.SaleId, item => item.TotalPaid, cancellationToken);
        }

        public async Task<Sale?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
        {
            return await _context.Sales
                .Where(s => s.AccountId == AccountId)
                .Include(s => s.Client)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        }

        public async Task<List<Sale>> GetByClientIdAsync(int clientId, CancellationToken cancellationToken = default)
        {
            return await _context.Sales
                .Where(s => s.AccountId == AccountId)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .Where(s => s.ClientId == clientId && s.Active)
                .OrderByDescending(s => s.TravelDate)
                .ToListAsync(cancellationToken);
        }

        public async Task<List<Sale>> GetByProviderIdAsync(int providerId, CancellationToken cancellationToken = default)
        {
            return await _context.Sales
                .Where(s => s.AccountId == AccountId)
                .Include(s => s.Client)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .Where(s => s.SaleProviders.Any(sp => sp.ProviderId == providerId) && s.Active)
                .OrderByDescending(s => s.TravelDate)
                .ToListAsync(cancellationToken);
        }

        public async Task<Sale> CreateAsync(Sale sale, CancellationToken cancellationToken = default)
        {
            sale.CreatedAt = DateTime.UtcNow;
            _context.Sales.Add(sale);
            await _context.SaveChangesAsync(cancellationToken);
            return sale;
        }

        public async Task<Sale> UpdateAsync(Sale sale, CancellationToken cancellationToken = default)
        {
            sale.ModifiedAt = DateTime.UtcNow;
            _context.Sales.Update(sale);
            await _context.SaveChangesAsync(cancellationToken);
            return sale;
        }

        public async Task<bool> DeleteAsync(int id, CancellationToken cancellationToken = default)
        {
            var sale = await GetByIdAsync(id, cancellationToken);

            if (sale == null)
                return false;

            // Eliminación lógica
            sale.Active = false;
            sale.ModifiedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(cancellationToken);

            return true;
        }

        public async Task<bool> ExistsByReservationNumberAsync(string reservationNumber, int? excludeId = null,
            CancellationToken cancellationToken = default)
        {
            var query = _context.Sales.Where(s =>
                s.AccountId == AccountId &&
                s.SaleProviders.Any(sp => sp.ReservationNumber == reservationNumber));

            if (excludeId.HasValue)
            {
                query = query.Where(s => s.Id != excludeId.Value);
            }

            return await query.AnyAsync(cancellationToken);
        }

        public async Task<decimal> GetTotalPaidAsync(int saleId, CancellationToken cancellationToken = default)
        {
            return await _context.Payments
                .Where(p => p.SaleId == saleId && p.AccountId == AccountId)
                .SumAsync(p => p.Amount, cancellationToken);
        }

        public async Task<decimal> GetRemainingBalanceAsync(int saleId, CancellationToken cancellationToken = default)
        {
            var sale = await _context.Sales
                .FirstOrDefaultAsync(s => s.Id == saleId && s.AccountId == AccountId, cancellationToken);

            if (sale == null)
                return 0;

            var totalPaid = await GetTotalPaidAsync(saleId, cancellationToken);
            return sale.TotalAmount - totalPaid;
        }
    }
}
