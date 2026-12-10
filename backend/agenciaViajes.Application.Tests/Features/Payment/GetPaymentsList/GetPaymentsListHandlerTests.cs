using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Features.Payment.GetPaymentsList;
using FluentAssertions;
using NSubstitute;
using PaymentEntity = agenciaViajes.Application.Domain.Entities.Payment;

namespace agenciaViajes.Application.Tests.Features.Payment.GetPaymentsList;

public class GetPaymentsListHandlerTests
{
    private readonly IPaymentRepository _paymentRepository = Substitute.For<IPaymentRepository>();
    private readonly GetPaymentsListHandler _handler;

    public GetPaymentsListHandlerTests()
    {
        _handler = new GetPaymentsListHandler(_paymentRepository);
    }

    [Fact]
    public async Task Handle_WithoutSaleId_UsesPagedQuery()
    {
        _paymentRepository.GetPageAsync(null, 1, 25, null, Arg.Any<CancellationToken>())
            .Returns(new agenciaViajes.Application.Domain.Shared.PagedResult<PaymentEntity>([], 1, 25, 0));

        var result = await _handler.Handle(new GetPaymentsListQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Items.Should().BeEmpty();
        await _paymentRepository.Received(1).GetPageAsync(null, 1, 25, null, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_WithSaleId_UsesPagedSaleFilter()
    {
        _paymentRepository.GetPageAsync(5, 1, 25, null, Arg.Any<CancellationToken>())
            .Returns(new agenciaViajes.Application.Domain.Shared.PagedResult<PaymentEntity>([], 1, 25, 0));

        var result = await _handler.Handle(new GetPaymentsListQuery(5), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        await _paymentRepository.Received(1).GetPageAsync(5, 1, 25, null, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_WhenPaymentsExist_MapsResponsesWithSaleInfo()
    {
        var payments = new List<PaymentEntity>
        {
            new()
            {
                Id = 1, SaleId = 3, FolioNumber = 10,
                PaymentType = agenciaViajes.Application.Domain.Entities.PaymentType.Anticipo,
                Amount = 1500m, Notes = "Enganche",
                Sale = new agenciaViajes.Application.Domain.Entities.Sale
                {
                    Id = 3,
                    Client = new agenciaViajes.Application.Domain.Entities.Client { Name = "Ana", LastName = "Ruiz" },
                    SaleProviders =
                    {
                        new agenciaViajes.Application.Domain.Entities.SaleProvider { ProviderId = 7, ReservationNumber = "RES-100" }
                    }
                }
            },
            new()
            {
                Id = 2, SaleId = 4, FolioNumber = 11,
                PaymentType = agenciaViajes.Application.Domain.Entities.PaymentType.Abono,
                Amount = 800m, Sale = null
            }
        };
        _paymentRepository.GetPageAsync(null, 1, 25, null, Arg.Any<CancellationToken>())
            .Returns(new agenciaViajes.Application.Domain.Shared.PagedResult<PaymentEntity>(payments, 1, 25, 2));
        _paymentRepository.GetFirstFolioBySaleIdsAsync(
            Arg.Any<IReadOnlyCollection<int>>(),
            Arg.Any<CancellationToken>())
            .Returns(new Dictionary<int, int> { [3] = 10, [4] = 11 });

        var result = await _handler.Handle(new GetPaymentsListQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Items.Should().HaveCount(2);
        result.Data.Items[0].Id.Should().Be(1);
        result.Data.Items[0].FolioNumber.Should().Be(10);
        result.Data.Items[0].IsFirstPayment.Should().BeTrue();
        result.Data.Items[0].SaleReservationNumber.Should().Be("RES-100");
        result.Data.Items[0].ClientName.Should().Be("Ana Ruiz");
        result.Data.Items[1].Id.Should().Be(2);
        result.Data.Items[1].IsFirstPayment.Should().BeTrue();
        result.Data.Items[1].SaleReservationNumber.Should().BeNull();
        result.Data.Items[1].ClientName.Should().BeNull();
    }
}
