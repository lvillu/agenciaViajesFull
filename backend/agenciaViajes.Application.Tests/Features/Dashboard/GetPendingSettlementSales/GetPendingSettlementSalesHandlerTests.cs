using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Dashboard.GetPendingSettlementSales;
using FluentAssertions;
using NSubstitute;
using ClientEntity = agenciaViajes.Application.Domain.Entities.Client;
using PaymentEntity = agenciaViajes.Application.Domain.Entities.Payment;
using ProviderEntity = agenciaViajes.Application.Domain.Entities.Provider;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Tests.Features.Dashboard.GetPendingSettlementSales;

public class GetPendingSettlementSalesHandlerTests
{
    [Fact]
    public async Task Handle_ReturnsMappedPagedSalesAndForwardsQuery()
    {
        var repository = Substitute.For<IDashboardRepository>();
        var sales = new PagedResult<SaleEntity>(
            [
                new SaleEntity
                {
                    Id = 7,
                    TotalAmount = 1000m,
                    TravelDate = new DateTime(2027, 1, 1),
                    Client = new ClientEntity { Name = "Ana", LastName = "Ruiz" },
                    SaleProviders =
                    {
                        new SaleProvider
                        {
                            Provider = new ProviderEntity { Name = "Hotel A" },
                            ReservationNumber = "RES-7"
                        }
                    },
                    Payments = [new PaymentEntity { Amount = 250m }]
                }
            ],
            2,
            10,
            16);
        repository.GetPendingSettlementSalesCurrentMonthAsync(
            2,
            10,
            "ana",
            Arg.Any<CancellationToken>()).Returns(sales);

        var handler = new GetPendingSettlementSalesHandler(repository);
        var result = await handler.Handle(
            new GetPendingSettlementSalesQuery(2, 10, "ana"),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Items.Should().ContainSingle();
        result.Data.Items[0].ClientName.Should().Be("Ana Ruiz");
        result.Data.Items[0].ProviderName.Should().Be("Hotel A");
        result.Data.Items[0].TotalPaid.Should().Be(250m);
        result.Data.Items[0].RemainingBalance.Should().Be(750m);
        result.Data.Page.Should().Be(2);
        result.Data.PageSize.Should().Be(10);
        result.Data.TotalCount.Should().Be(16);
    }
}
