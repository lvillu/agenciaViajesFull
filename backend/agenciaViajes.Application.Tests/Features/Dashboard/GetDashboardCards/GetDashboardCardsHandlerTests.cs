using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Features.Dashboard.GetDashboardCards;
using FluentAssertions;
using NSubstitute;

namespace agenciaViajes.Application.Tests.Features.Dashboard.GetDashboardCards;

public class GetDashboardCardsHandlerTests
{
    private readonly IDashboardRepository _dashboardRepository = Substitute.For<IDashboardRepository>();
    private readonly GetDashboardCardsHandler _handler;

    public GetDashboardCardsHandlerTests()
    {
        _handler = new GetDashboardCardsHandler(_dashboardRepository);
    }

    [Fact]
    public async Task Handle_WhenDataExists_ReturnsSummaryCounts()
    {
        _dashboardRepository.GetEstimatedProfitCurrentMonthAsync(Arg.Any<CancellationToken>()).Returns(1500m);
        _dashboardRepository.GetPendingSettlementSalesCurrentMonthCountAsync(Arg.Any<CancellationToken>()).Returns(2);
        _dashboardRepository.GetNearCancellationSalesCountAsync(5, Arg.Any<CancellationToken>()).Returns(1);

        var result = await _handler.Handle(new GetDashboardCardsQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().NotBeNull();
        result.Data!.EstimatedProfitCurrentMonth.Should().Be(1500m);

        result.Data.PendingSettlementCount.Should().Be(2);
        result.Data.NearCancellationCount.Should().Be(1);
    }

    [Fact]
    public async Task Handle_WhenNoData_ReturnsEmptyCards()
    {
        _dashboardRepository.GetEstimatedProfitCurrentMonthAsync(Arg.Any<CancellationToken>()).Returns(0m);
        _dashboardRepository.GetPendingSettlementSalesCurrentMonthCountAsync(Arg.Any<CancellationToken>()).Returns(0);
        _dashboardRepository.GetNearCancellationSalesCountAsync(5, Arg.Any<CancellationToken>()).Returns(0);

        var result = await _handler.Handle(new GetDashboardCardsQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.EstimatedProfitCurrentMonth.Should().Be(0m);
        result.Data.PendingSettlementCount.Should().Be(0);
        result.Data.NearCancellationCount.Should().Be(0);
    }
}
