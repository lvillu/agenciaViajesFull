using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Dashboard.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Dashboard.GetPendingSettlementSales
{
    public sealed class GetPendingSettlementSalesHandler
        : IRequestHandler<GetPendingSettlementSalesQuery, Result<PagedResult<DashboardSaleItem>>>
    {
        private readonly IDashboardRepository _dashboardRepository;

        public GetPendingSettlementSalesHandler(IDashboardRepository dashboardRepository)
        {
            _dashboardRepository = dashboardRepository;
        }

        public async Task<Result<PagedResult<DashboardSaleItem>>> Handle(
            GetPendingSettlementSalesQuery request,
            CancellationToken cancellationToken)
        {
            var sales = await _dashboardRepository.GetPendingSettlementSalesCurrentMonthAsync(
                request.Page,
                request.PageSize,
                request.SearchTerm,
                cancellationToken);

            return Result<PagedResult<DashboardSaleItem>>.Success(
                sales.Map(DashboardSaleItemMapper.Map));
        }
    }
}
