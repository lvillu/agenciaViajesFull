using agenciaViajes.Application.Features.Payment.Common.Requests;
using agenciaViajes.Application.Features.Payment.CreatePayment;
using agenciaViajes.Application.Features.Payment.DeletePayment;
using agenciaViajes.Application.Features.Payment.GetPaymentById;
using agenciaViajes.Application.Features.Payment.GetPaymentsList;
using agenciaViajes.Application.Features.Payment.UpdatePayment;
using agenciaViajes.Application.Domain.Shared;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace agenciaViajes.Application.Features.Configurations.Routes
{
    public static class PaymentRoutes
    {
        public const string ROUTE_TAGS = "Payment";
        public const string BASE_URL = "/api/Payment";

        public static void AddPaymentRoutes(this IEndpointRouteBuilder app)
        {
            var paymentGroup = app.MapGroup(BASE_URL)
                .WithTags(ROUTE_TAGS)
                .RequireAuthorization();

            paymentGroup.MapGet("/", GetPaymentsList)
                .WithName("GetPayments")
                .WithSummary("Get a page of payments")
                .WithDescription("Returns payments for all sales or a specific sale, with optional search.")
                .Produces(StatusCodes.Status200OK);
            paymentGroup.MapGet("/{id:int}", GetPaymentById);
            paymentGroup.MapPost("/", CreatePayment);
            paymentGroup.MapPut("/{id:int}", UpdatePayment);
            paymentGroup.MapDelete("/{id:int}", DeletePayment);
        }

        private static async Task<IResult> GetPaymentsList(
            ISender sender,
            [FromQuery] int? saleId,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = PaginationParameters.DefaultPageSize,
            [FromQuery] string? searchTerm = null,
            CancellationToken cancellationToken = default)
        {
            var response = await sender.Send(
                new GetPaymentsListQuery(saleId, page, pageSize, searchTerm),
                cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> GetPaymentById(
            int id,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new GetPaymentByIdQuery(id), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.NotFound(response);
        }

        private static async Task<IResult> CreatePayment(
            CreatePaymentRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new CreatePaymentCommand(request), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> UpdatePayment(
            int id,
            UpdatePaymentRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new UpdatePaymentCommand(id, request), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> DeletePayment(
            int id,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new DeletePaymentCommand(id), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.NotFound(response);
        }
    }
}
