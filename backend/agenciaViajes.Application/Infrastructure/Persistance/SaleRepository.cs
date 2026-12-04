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

        public SaleRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<PagedResult<Sale>> GetPageAsync(
            bool includeInactive,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default)
        {
            var pagination = PaginationParameters.Normalize(page, pageSize);
            var query = _context.Sales
                .AsNoTracking()
                .Include(s => s.Client)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .AsQueryable();

            if (!includeInactive)
            {
                query = query.Where(s => s.Active);
            }

            if (!string.IsNullOrWhiteSpace(searchTerm))
            {
                var pattern = $"%{searchTerm.Trim()}%";
                query = query.Where(s =>
                    s.Description != null && EF.Functions.ILike(s.Description, pattern)
                    || s.ReservationNumber != null && EF.Functions.ILike(s.ReservationNumber, pattern)
                    || s.Client != null && (
                        EF.Functions.ILike(s.Client.Name, pattern)
                        || EF.Functions.ILike(s.Client.LastName, pattern))
                    || s.SaleProviders.Any(sp =>
                        sp.ReservationNumber != null && EF.Functions.ILike(sp.ReservationNumber, pattern)
                        || sp.Provider != null && EF.Functions.ILike(sp.Provider.Name, pattern)));
            }

            var totalCount = await query.CountAsync(cancellationToken);
            var items = await query
                .OrderByDescending(s => s.TravelDate)
                .ThenByDescending(s => s.Id)
                .Skip(pagination.Offset)
                .Take(pagination.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<Sale>(items, pagination.Page, pagination.PageSize, totalCount);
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
                .Where(payment => saleIds.Contains(payment.SaleId))
                .GroupBy(payment => payment.SaleId)
                .Select(group => new { SaleId = group.Key, TotalPaid = group.Sum(payment => payment.Amount) })
                .ToDictionaryAsync(item => item.SaleId, item => item.TotalPaid, cancellationToken);
        }

        public async Task<Sale?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
        {
            return await _context.Sales
                .Include(s => s.Client)
                .Include(s => s.Provider)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
        }

        public async Task<List<Sale>> GetByClientIdAsync(int clientId, CancellationToken cancellationToken = default)
        {
            return await _context.Sales
                .Include(s => s.Provider)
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

        public async Task<bool> ExistsByReservationNumberAsync(string reservationNumber, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            var query = _context.Sales.Where(s => s.ReservationNumber == reservationNumber);

            if (excludeId.HasValue)
            {
                query = query.Where(s => s.Id != excludeId.Value);
            }

            return await query.AnyAsync(cancellationToken);
        }

        public async Task<decimal> GetTotalPaidAsync(int saleId, CancellationToken cancellationToken = default)
        {
            return await _context.Payments
                .Where(p => p.SaleId == saleId)
                .SumAsync(p => p.Amount, cancellationToken);
        }

        public async Task<decimal> GetRemainingBalanceAsync(int saleId, CancellationToken cancellationToken = default)
        {
            var sale = await _context.Sales
                .FirstOrDefaultAsync(s => s.Id == saleId, cancellationToken);

            if (sale == null)
                return 0;

            var totalPaid = await GetTotalPaidAsync(saleId, cancellationToken);
            return sale.TotalAmount - totalPaid;
        }
    }
}
