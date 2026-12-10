using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Features.Dashboard.GetMonthlyProfitsChart;
using FluentAssertions;
using NSubstitute;
using PaymentEntity = agenciaViajes.Application.Domain.Entities.Payment;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Tests.Features.Dashboard.GetMonthlyProfitsChart;

public class GetMonthlyProfitsChartHandlerTests
{
    // Índice 11 = mes en curso; 10 = mes anterior, etc.
    private const int CurrentMonth = 11;
    private const int PreviousMonth = 10;

    private readonly IDashboardRepository _dashboardRepository = Substitute.For<IDashboardRepository>();
    private readonly GetMonthlyProfitsChartHandler _handler;

    public GetMonthlyProfitsChartHandlerTests()
    {
        _handler = new GetMonthlyProfitsChartHandler(_dashboardRepository);
    }

    [Fact]
    public async Task Handle_Always_Returns12MonthsWithProfitDataset()
    {
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Labels.Should().HaveCount(12);
        result.Data.Datasets.Should().HaveCount(1);
        result.Data.Datasets[0].Label.Should().Be("Ganancias (MXN)");
        result.Data.Datasets[0].Data.Should().HaveCount(12);
        result.Data.Datasets[0].Data.Should().OnlyContain(v => v == 0m);
    }

    [Fact]
    public async Task Handle_WhenSaleSettles_RecognizesProfitInSettlementMonth()
    {
        // Creada hace 3 meses, liquidada el mes pasado: la ganancia va al mes del
        // pago que completó el total, no al de la creación.
        var sale = BuildSale(
            total: 2000m,
            profitPercentage: 10m,
            createdAt: DateTime.UtcNow.AddMonths(-3),
            payments:
            [
                (500m, DateTime.UtcNow.AddMonths(-2), null),
                (1500m, DateTime.UtcNow.AddMonths(-1), null)
            ]);
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([sale]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        var data = result.Data!.Datasets[0].Data;
        data[PreviousMonth].Should().Be(200m);
        data.Sum().Should().Be(200m);
    }

    [Fact]
    public async Task Handle_WhenSaleHasOnlyPartialPayments_DoesNotRecognizeProfit()
    {
        var sale = BuildSale(
            total: 2000m,
            profitPercentage: 10m,
            createdAt: DateTime.UtcNow,
            payments: [(500m, DateTime.UtcNow, null)]);
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([sale]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        result.Data!.Datasets[0].Data.Should().OnlyContain(v => v == 0m);
    }

    [Fact]
    public async Task Handle_WhenSaleIsOverpaid_UsesFirstPaymentThatCoversTotal()
    {
        // El pago que cruza el total es el tercero (mes anterior); el cuarto ya
        // no cambia el mes de reconocimiento.
        var sale = BuildSale(
            total: 3000m,
            profitPercentage: 10m,
            createdAt: DateTime.UtcNow.AddMonths(-4),
            payments:
            [
                (1000m, DateTime.UtcNow.AddMonths(-3), null),
                (1000m, DateTime.UtcNow.AddMonths(-2), null),
                (1000m, DateTime.UtcNow.AddMonths(-1), null),
                (200m, DateTime.UtcNow, null)
            ]);
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([sale]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        var data = result.Data!.Datasets[0].Data;
        data[PreviousMonth].Should().Be(300m);
        data[CurrentMonth].Should().Be(0m);
    }

    [Fact]
    public async Task Handle_WhenSaleIsDollar_ConvertsWithAverageRateOfPayments()
    {
        var sale = BuildSale(
            total: 100m,
            profitPercentage: 10m,
            createdAt: DateTime.UtcNow,
            payments: [(100m, DateTime.UtcNow, 20m)],
            isDollar: true);
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([sale]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        // 100 USD × 20 MXN/USD = 2,000 MXN; 10 % = 200
        result.Data!.Datasets[0].Data[CurrentMonth].Should().Be(200m);
    }

    [Fact]
    public async Task Handle_WhenSaleHasNonCommissionableAmount_AppliesPercentageOnlyToCommissionBase()
    {
        var sale = BuildSale(
            total: 2000m,
            profitPercentage: 10m,
            createdAt: DateTime.UtcNow,
            payments: [(2000m, DateTime.UtcNow, null)],
            commissionableAmount: 1000m);
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([sale]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        result.Data!.Datasets[0].Data[CurrentMonth].Should().Be(100m);
    }

    [Fact]
    public async Task Handle_WhenSaleHasNoProfitPercentage_IsIgnored()
    {
        var sale = BuildSale(
            total: 1000m,
            profitPercentage: null,
            createdAt: DateTime.UtcNow,
            payments: [(1000m, DateTime.UtcNow, null)]);
        _dashboardRepository.GetSalesLast12MonthsAsync(Arg.Any<CancellationToken>()).Returns([sale]);

        var result = await _handler.Handle(new GetMonthlyProfitsChartQuery(), CancellationToken.None);

        result.Data!.Datasets[0].Data.Should().OnlyContain(v => v == 0m);
    }

    private static SaleEntity BuildSale(
        decimal total,
        decimal? profitPercentage,
        DateTime createdAt,
        (decimal Amount, DateTime Date, decimal? Rate)[] payments,
        bool isDollar = false,
        decimal? commissionableAmount = null) =>
        new()
        {
            Id = 1,
            TotalAmount = total,
            IsDollar = isDollar,
            ProfitPercentage = profitPercentage,
            CommissionableAmount = commissionableAmount,
            CreatedAt = createdAt,
            Payments = payments
                .Select((p, i) => new PaymentEntity
                {
                    Id = i + 1,
                    Amount = p.Amount,
                    PaymentDate = p.Date,
                    ExchangeRate = p.Rate
                })
                .ToList()
        };
}
