using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Infrastructure.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace agenciaViajes.Application.Infrastructure.Persistance
{
    public class DashboardRepository : IDashboardRepository
    {
        private readonly AppDbContext _context;
        private readonly IAccountService _accountService;
        private readonly IMemoryCache _cache;

        public DashboardRepository(AppDbContext context, IAccountService accountService, IMemoryCache cache)
        {
            _context = context;
            _accountService = accountService;
            _cache = cache;
        }

        // Tenant actual resuelto desde el JWT (claim accountId).
        private Guid AccountId => _accountService.AccountId;

        /// <summary>
        /// Ganancias reconocidas en el mes en curso: solo las ventas que se
        /// liquidan este mes (el pago que completa el total cae en el mes).
        /// Las ventas en dólares se convierten a MXN usando el promedio de tipos
        /// de cambio de sus pagos.
        /// </summary>
        public async Task<decimal> GetEstimatedProfitCurrentMonthAsync(CancellationToken cancellationToken = default)
        {
            var today = DateTime.UtcNow;
            var monthStart = new DateTime(today.Year, today.Month, 1, 0, 0, 0, DateTimeKind.Utc);
            var nextMonth = monthStart.AddMonths(1);

            // Candidatas: con algún pago en el mes (evita cargar todo el histórico).
            var sales = await _context.Sales
                .Include(s => s.Payments)
                .Where(s => s.Active
                    && s.AccountId == AccountId
                    && s.ProfitPercentage.HasValue
                    && s.Payments!.Any(p => p.PaymentDate >= monthStart && p.PaymentDate < nextMonth))
                .ToListAsync(cancellationToken);

            decimal totalProfit = 0;
            foreach (var sale in sales)
            {
                // El pago que liquida pudo ser anterior: solo cuenta si cae en el mes.
                var settlementDate = sale.SettlementPayment?.PaymentDate;
                if (settlementDate is null || settlementDate < monthStart || settlementDate >= nextMonth)
                    continue;

                var amountMXN = GetAmountInMXN(sale);
                if (sale.TotalAmount > 0) amountMXN *= sale.CommissionBase / sale.TotalAmount;
                totalProfit += amountMXN * sale.ProfitPercentage!.Value / 100;
            }

            return Math.Round(totalProfit, 2);
        }

        /// <summary>
        /// Reservas cuya fecha límite de pago final vence en el mes en curso y que no han sido liquidadas.
        /// </summary>
        public async Task<int> GetPendingSettlementSalesCurrentMonthCountAsync(CancellationToken cancellationToken = default)
        {
            var today = DateTime.UtcNow;
            var monthStart = new DateTime(today.Year, today.Month, 1, 0, 0, 0, DateTimeKind.Utc);
            var nextMonth = monthStart.AddMonths(1);

            return await GetPendingSettlementSalesCurrentMonthQuery(monthStart, nextMonth, null)
                .CountAsync(cancellationToken);
        }

        public async Task<PagedResult<Sale>> GetPendingSettlementSalesCurrentMonthAsync(
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default)
        {
            var pagination = PaginationParameters.Normalize(page, pageSize);
            var today = DateTime.UtcNow;
            var monthStart = new DateTime(today.Year, today.Month, 1, 0, 0, 0, DateTimeKind.Utc);
            var nextMonth = monthStart.AddMonths(1);
            var query = GetPendingSettlementSalesCurrentMonthQuery(monthStart, nextMonth, searchTerm);
            var totalCount = await query.CountAsync(cancellationToken);
            var items = await query
                .Include(s => s.Client)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .OrderBy(s => s.FinalPaymentDueDate)
                .ThenBy(s => s.Id)
                .Skip(pagination.Offset)
                .Take(pagination.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<Sale>(items, pagination.Page, pagination.PageSize, totalCount);
        }

        /// <summary>
        /// Reservas cuya fecha límite de pago vence dentro de los próximos N días y que no han sido liquidadas.
        /// </summary>
        public async Task<int> GetNearCancellationSalesCountAsync(
            int daysBeforeCancellation = 5,
            CancellationToken cancellationToken = default)
        {
            var today = DateTime.SpecifyKind(DateTime.UtcNow.Date, DateTimeKind.Utc);
            var exclusiveLimitDate = today.AddDays(daysBeforeCancellation + 1);

            return await GetNearCancellationSalesQuery(today, exclusiveLimitDate, null)
                .CountAsync(cancellationToken);
        }

        public async Task<PagedResult<Sale>> GetNearCancellationSalesAsync(
            int daysBeforeCancellation,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default)
        {
            var pagination = PaginationParameters.Normalize(page, pageSize);
            var today = DateTime.SpecifyKind(DateTime.UtcNow.Date, DateTimeKind.Utc);
            var exclusiveLimitDate = today.AddDays(daysBeforeCancellation + 1);
            var query = GetNearCancellationSalesQuery(today, exclusiveLimitDate, searchTerm);
            var totalCount = await query.CountAsync(cancellationToken);
            var items = await query
                .Include(s => s.Client)
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .OrderBy(s => s.FinalPaymentDueDate)
                .ThenBy(s => s.Id)
                .Skip(pagination.Offset)
                .Take(pagination.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<Sale>(items, pagination.Page, pagination.PageSize, totalCount);
        }

        private IQueryable<Sale> GetPendingSettlementSalesCurrentMonthQuery(
            DateTime monthStart,
            DateTime nextMonth,
            string? searchTerm) =>
            ApplySearch(
                GetUnsettledSalesQuery()
                    .Where(s => s.FinalPaymentDueDate >= monthStart && s.FinalPaymentDueDate < nextMonth),
                searchTerm);

        private IQueryable<Sale> GetNearCancellationSalesQuery(
            DateTime startDate,
            DateTime exclusiveLimitDate,
            string? searchTerm) =>
            ApplySearch(
                GetUnsettledSalesQuery()
                    .Where(s => s.FinalPaymentDueDate >= startDate && s.FinalPaymentDueDate < exclusiveLimitDate),
                searchTerm);

        private IQueryable<Sale> GetUnsettledSalesQuery() =>
            _context.Sales
                .AsNoTracking()
                .Where(s => s.Active
                    && s.AccountId == AccountId
                    && s.FinalPaymentDueDate.HasValue
                    && (!s.Payments!.Any()
                        || s.Payments!.Sum(p => p.Amount) < s.TotalAmount));

        private static IQueryable<Sale> ApplySearch(IQueryable<Sale> query, string? searchTerm)
        {
            if (string.IsNullOrWhiteSpace(searchTerm))
            {
                return query;
            }

            var pattern = $"%{searchTerm.Trim()}%";
            return query.Where(s =>
                s.Description != null && EF.Functions.ILike(s.Description, pattern)
                || s.Client != null && (
                    EF.Functions.ILike(s.Client.Name, pattern)
                    || EF.Functions.ILike(s.Client.LastName, pattern))
                || s.SaleProviders.Any(sp =>
                    sp.ReservationNumber != null && EF.Functions.ILike(sp.ReservationNumber, pattern)
                    || sp.Provider != null && EF.Functions.ILike(sp.Provider.Name, pattern)));
        }

        /// <summary>
        /// Ventas activas de los últimos 12 meses. Los 3 endpoints de charts
        /// consumen este mismo método: se cachea 60s por cuenta para no
        /// repetir la carga pesada en cada gráfico.
        /// Incluye también ventas creadas antes del periodo pero con pagos
        /// dentro de él, porque la ganancia se reconoce al liquidarse.
        /// </summary>
        public async Task<List<Sale>> GetSalesLast12MonthsAsync(CancellationToken cancellationToken = default)
        {
            var cacheKey = $"dashboard-12m-{AccountId}";
            if (_cache.TryGetValue(cacheKey, out List<Sale>? cached) && cached is not null)
            {
                return cached;
            }

            var today = DateTime.UtcNow;
            var startDate = DateTime.SpecifyKind(new DateTime(today.Year, today.Month, 1).AddMonths(-11), DateTimeKind.Utc);
            var sales = await _context.Sales
                .AsNoTracking()
                .Include(s => s.SaleProviders)
                    .ThenInclude(sp => sp.Provider)
                .Include(s => s.Payments)
                .Where(s => s.Active && s.AccountId == AccountId &&
                    (s.CreatedAt >= startDate ||
                     s.Payments!.Any(p => p.PaymentDate >= startDate)))
                .ToListAsync(cancellationToken);

            _cache.Set(cacheKey, sales, TimeSpan.FromSeconds(60));
            return sales;
        }

        // ─────────────────────────────────────────────────────────
        // Helper: convertir monto a MXN usando promedio de tipos
        // de cambio de los pagos de la venta.
        // ─────────────────────────────────────────────────────────
        private static decimal GetAmountInMXN(Sale sale)
        {
            if (!sale.IsDollar) return sale.TotalAmount;

            var rates = sale.Payments?
                .Where(p => p.ExchangeRate.HasValue && p.ExchangeRate > 0)
                .Select(p => p.ExchangeRate!.Value)
                .ToList();

            if (rates == null || rates.Count == 0)
                return sale.TotalAmount; // Sin tipo de cambio disponible, se toma tal cual

            return sale.TotalAmount * rates.Average();
        }
    }
}
