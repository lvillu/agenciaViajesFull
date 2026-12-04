using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Dashboard.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Dashboard.GetNearCancellationSales
{
    public sealed record GetNearCancellationSalesQuery(
        int Page = 1,
        int PageSize = PaginationParameters.DefaultPageSize,
        string? SearchTerm = null) : IRequest<Result<PagedResult<DashboardSaleItem>>> { }
}
