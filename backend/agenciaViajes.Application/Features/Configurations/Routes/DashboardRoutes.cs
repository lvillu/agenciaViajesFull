using agenciaViajes.Application.Features.Dashboard.GetDashboardCards;
using agenciaViajes.Application.Features.Dashboard.GetMonthlyProfitsChart;
using agenciaViajes.Application.Features.Dashboard.GetMonthlySalesChart;
using agenciaViajes.Application.Features.Dashboard.GetNearCancellationSales;
using agenciaViajes.Application.Features.Dashboard.GetPendingSettlementSales;
using agenciaViajes.Application.Features.Dashboard.GetSalesByProviderChart;
using agenciaViajes.Application.Domain.Shared;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace agenciaViajes.Application.Features.Configurations.Routes
{
    public static class DashboardRoutes
    {
        public const string ROUTE_TAGS = "Dashboard";
        public const string BASE_URL = "/api/Dashboard";

        public static void AddDashboardRoutes(this IEndpointRouteBuilder app)
        {
            var group = app.MapGroup(BASE_URL)
                .WithTags(ROUTE_TAGS)
                .RequireAuthorization();

            group.MapGet("/cards", GetDashboardCards);
            group.MapGet("/pending-settlements", GetPendingSettlementSales)
                .WithName("GetDashboardPendingSettlements")
                .WithSummary("Get a page of pending settlements")
                .WithDescription("Returns unsettled sales due in the current month.")
                .Produces(StatusCodes.Status200OK);
            group.MapGet("/near-cancellation", GetNearCancellationSales)
                .WithName("GetDashboardNearCancellations")
                .WithSummary("Get a page of sales near cancellation")
                .WithDescription("Returns unsettled sales due within the next five days.")
                .Produces(StatusCodes.Status200OK);
            group.MapGet("/charts/monthly-sales", GetMonthlySalesChart);
            group.MapGet("/charts/sales-by-provider", GetSalesByProviderChart);
            group.MapGet("/charts/monthly-profits", GetMonthlyProfitsChart);
        }

        private static async Task<IResult> GetDashboardCards(
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new GetDashboardCardsQuery(), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> GetPendingSettlementSales(
            ISender sender,
            int page = 1,
            int pageSize = PaginationParameters.DefaultPageSize,
            string? searchTerm = null,
            CancellationToken cancellationToken = default)
        {
            var response = await sender.Send(
                new GetPendingSettlementSalesQuery(page, pageSize, searchTerm),
                cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> GetNearCancellationSales(
            ISender sender,
            int page = 1,
            int pageSize = PaginationParameters.DefaultPageSize,
            string? searchTerm = null,
            CancellationToken cancellationToken = default)
        {
            var response = await sender.Send(
                new GetNearCancellationSalesQuery(page, pageSize, searchTerm),
                cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> GetMonthlySalesChart(
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new GetMonthlySalesChartQuery(), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> GetSalesByProviderChart(
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new GetSalesByProviderChartQuery(), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> GetMonthlyProfitsChart(
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new GetMonthlyProfitsChartQuery(), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }
    }
}
