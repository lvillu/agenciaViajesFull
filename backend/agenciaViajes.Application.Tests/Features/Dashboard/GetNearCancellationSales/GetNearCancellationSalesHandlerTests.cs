using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Dashboard.GetNearCancellationSales;
using FluentAssertions;
using NSubstitute;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Tests.Features.Dashboard.GetNearCancellationSales;

public class GetNearCancellationSalesHandlerTests
{
    [Fact]
    public async Task Handle_UsesFiveDayWindowAndMapsPage()
    {
        var repository = Substitute.For<IDashboardRepository>();
        repository.GetNearCancellationSalesAsync(
            5,
            1,
            25,
            null,
            Arg.Any<CancellationToken>())
            .Returns(new PagedResult<SaleEntity>(
                [new SaleEntity { Id = 3, TotalAmount = 500m, TravelDate = new DateTime(2027, 2, 1) }],
                1,
                25,
                1));

        var handler = new GetNearCancellationSalesHandler(repository);
        var result = await handler.Handle(new GetNearCancellationSalesQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Items.Should().ContainSingle();
        result.Data.Items[0].Id.Should().Be(3);
        result.Data.TotalCount.Should().Be(1);
        await repository.Received(1).GetNearCancellationSalesAsync(
            5,
            1,
            25,
            null,
            Arg.Any<CancellationToken>());
    }
}
