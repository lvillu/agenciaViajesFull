using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Dashboard.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Dashboard.GetDashboardCards
{
    public class GetDashboardCardsHandler : IRequestHandler<GetDashboardCardsQuery, Result<DashboardCardsResponse>>
    {
        private readonly IDashboardRepository _dashboardRepository;

        public GetDashboardCardsHandler(IDashboardRepository dashboardRepository)
        {
            _dashboardRepository = dashboardRepository;
        }

        public async Task<Result<DashboardCardsResponse>> Handle(
            GetDashboardCardsQuery request,
            CancellationToken cancellationToken)
        {
            var estimatedProfit = await _dashboardRepository.GetEstimatedProfitCurrentMonthAsync(cancellationToken);
            var pendingSettlementCount = await _dashboardRepository.GetPendingSettlementSalesCurrentMonthCountAsync(cancellationToken);
            var nearCancellationCount = await _dashboardRepository.GetNearCancellationSalesCountAsync(5, cancellationToken);

            var response = new DashboardCardsResponse
            {
                EstimatedProfitCurrentMonth = estimatedProfit,
                PendingSettlementCount = pendingSettlementCount,
                NearCancellationCount = nearCancellationCount
            };

            return Result<DashboardCardsResponse>.Success(response);
        }
    }
}
