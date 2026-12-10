using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Payment.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Payment.GetPaymentsList
{
    public class GetPaymentsListHandler : IRequestHandler<GetPaymentsListQuery, Result<PagedResult<PaymentResponse>>>
    {
        private readonly IPaymentRepository _paymentRepository;

        public GetPaymentsListHandler(IPaymentRepository paymentRepository)
        {
            _paymentRepository = paymentRepository;
        }

        public async Task<Result<PagedResult<PaymentResponse>>> Handle(GetPaymentsListQuery request, CancellationToken cancellationToken)
        {
            var payments = await _paymentRepository.GetPageAsync(
                request.SaleId,
                request.Page,
                request.PageSize,
                request.SearchTerm,
                cancellationToken);
            var firstFolioBySaleId = await _paymentRepository.GetFirstFolioBySaleIdsAsync(
                payments.Items.Select(payment => payment.SaleId).Distinct().ToArray(),
                cancellationToken);

            var responses = payments.Map(payment => new PaymentResponse
            {
                Id = payment.Id,
                SaleId = payment.SaleId,
                FolioNumber = payment.FolioNumber,
                PaymentType = (int)payment.PaymentType,
                PaymentTypeName = payment.PaymentType.ToString(),
                IsFirstPayment = firstFolioBySaleId.TryGetValue(payment.SaleId, out var firstFolio)
                    && payment.FolioNumber == firstFolio,
                SaleReservationNumber = payment.Sale?.SaleProviders.FirstOrDefault()?.ReservationNumber,
                ClientName = payment.Sale?.Client != null ? $"{payment.Sale.Client.Name} {payment.Sale.Client.LastName}" : null,
                PaymentDate = payment.PaymentDate,
                Amount = payment.Amount,
                ExchangeRate = payment.ExchangeRate,
                AmountMXN = payment.AmountMXN,
                TransactionFee = payment.TransactionFee,
                Notes = payment.Notes,
                CreatedAt = payment.CreatedAt,
                ModifiedAt = payment.ModifiedAt
            });

            return Result<PagedResult<PaymentResponse>>.Success(responses);
        }
    }
}
