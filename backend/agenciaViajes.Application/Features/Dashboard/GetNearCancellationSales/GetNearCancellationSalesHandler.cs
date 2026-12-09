using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Dashboard.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Dashboard.GetNearCancellationSales
{
    public sealed class GetNearCancellationSalesHandler
        : IRequestHandler<GetNearCancellationSalesQuery, Result<PagedResult<DashboardSaleItem>>>
    {
        private const int DaysBeforeCancellation = 5;
        private readonly IDashboardRepository _dashboardRepository;

        public GetNearCancellationSalesHandler(IDashboardRepository dashboardRepository)
        {
            _dashboardRepository = dashboardRepository;
        }

        public async Task<Result<PagedResult<DashboardSaleItem>>> Handle(
            GetNearCancellationSalesQuery request,
            CancellationToken cancellationToken)
        {
            var sales = await _dashboardRepository.GetNearCancellationSalesAsync(
                DaysBeforeCancellation,
                request.Page,
                request.PageSize,
                request.SearchTerm,
                cancellationToken);

            return Result<PagedResult<DashboardSaleItem>>.Success(
                sales.Map(DashboardSaleItemMapper.Map));
        }
    }
}
