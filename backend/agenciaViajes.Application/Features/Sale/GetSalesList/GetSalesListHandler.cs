using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Sale.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Sale.GetSalesList
{
    public class GetSalesListHandler : IRequestHandler<GetSalesListQuery, Result<PagedResult<SaleResponse>>>
    {
        private readonly ISaleRepository _saleRepository;

        public GetSalesListHandler(ISaleRepository saleRepository)
        {
            _saleRepository = saleRepository;
        }

        public async Task<Result<PagedResult<SaleResponse>>> Handle(GetSalesListQuery request, CancellationToken cancellationToken)
        {
            var sales = await _saleRepository.GetPageAsync(
                request.IncludeInactive,
                request.Page,
                request.PageSize,
                request.SearchTerm,
                cancellationToken);
            var totalPaidBySaleId = await _saleRepository.GetPaidTotalsBySaleIdsAsync(
                sales.Items.Select(sale => sale.Id).ToArray(),
                cancellationToken);

            var responses = sales.Map(sale =>
            {
                var totalPaid = totalPaidBySaleId.GetValueOrDefault(sale.Id);
                var remainingBalance = sale.TotalAmount - totalPaid;
                return new SaleResponse
                {
                    Id = sale.Id,
                    ClientId = sale.ClientId,
                    ClientName = sale.Client != null ? $"{sale.Client.Name} {sale.Client.LastName}" : null,
                    ProviderId = sale.SaleProviders.FirstOrDefault()?.ProviderId,
                    ProviderName = sale.SaleProviders.FirstOrDefault()?.Provider?.Name,
                    ReservationNumber = sale.SaleProviders.FirstOrDefault()?.ReservationNumber,
                    Description = sale.Description,
                    TotalAmount = sale.TotalAmount,
                    IsDollar = sale.IsDollar,
                    ProfitPercentage = sale.ProfitPercentage,
                    ProfitAmount = sale.ProfitPercentage.HasValue ? Math.Round(sale.CommissionBase * sale.ProfitPercentage.Value / 100, 2) : null,
                    CommissionableAmount = sale.CommissionableAmount,
                    NonCommissionableAmount = sale.NonCommissionableAmount,
                    RequiredDeposit = sale.RequiredDeposit,
                    FinalPaymentDueDate = sale.FinalPaymentDueDate,
                    TravelDate = sale.TravelDate,
                    ReturnDate = sale.ReturnDate,
                    Status = sale.Status,
                    Active = sale.Active,
                    TotalPaid = totalPaid,
                    RemainingBalance = remainingBalance,
                    CreatedAt = sale.CreatedAt,
                    ModifiedAt = sale.ModifiedAt,
                    Providers = sale.SaleProviders.Select(sp => new SaleProviderDto
                    {
                        Id = sp.Id,
                        ProviderId = sp.ProviderId,
                        ProviderName = sp.Provider?.Name,
                        ProviderAcronym = sp.Provider?.Acronym,
                        ReservationNumber = sp.ReservationNumber
                    }).ToList()
                };
            });

            return Result<PagedResult<SaleResponse>>.Success(responses);
        }
    }
}
