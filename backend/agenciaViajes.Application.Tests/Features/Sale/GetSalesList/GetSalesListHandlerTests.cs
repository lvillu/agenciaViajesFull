using agenciaViajes.Application.Features.Sale.GetSalesList;
using FluentAssertions;
using NSubstitute;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using ClientEntity = agenciaViajes.Application.Domain.Entities.Client;
using ProviderEntity = agenciaViajes.Application.Domain.Entities.Provider;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Tests.Features.Sale.GetSalesList
{
    public class GetSalesListHandlerTests
    {
        private readonly ISaleRepository _saleRepository = Substitute.For<ISaleRepository>();
        private readonly GetSalesListHandler _handler;

        public GetSalesListHandlerTests()
        {
            _handler = new GetSalesListHandler(_saleRepository);
        }

        private static SaleEntity BuildSale(int id, decimal totalAmount, string reservationNumber) => new()
        {
            Id = id,
            ClientId = 1,
            ProviderId = 2,
            ReservationNumber = reservationNumber,
            Description = $"Venta {reservationNumber}",
            TotalAmount = totalAmount,
            IsDollar = false,
            ProfitPercentage = 10m,
            RequiredDeposit = totalAmount * 0.2m,
            FinalPaymentDueDate = new DateTime(2026, 9, 1, 12, 0, 0, DateTimeKind.Utc),
            TravelDate = new DateTime(2026, 9, 10, 12, 0, 0, DateTimeKind.Utc),
            ReturnDate = new DateTime(2026, 9, 17, 12, 0, 0, DateTimeKind.Utc),
            Status = "Pendiente",
            Active = true,
            CreatedAt = new DateTime(2026, 5, 1, 12, 0, 0, DateTimeKind.Utc),
            Client = new ClientEntity
            {
                Id = 1,
                Name = "Juan",
                LastName = "Pérez",
                Phone = "+56912345678",
                Active = true
            },
            Provider = new ProviderEntity
            {
                Id = 2,
                Name = "AeroTravel",
                Acronym = "ATR",
                Email = "contacto@aerotravel.com",
                Phone = "+56987654321",
                ProviderContactName = "Ana Gómez",
                Active = true
            },
            SaleProviders =
            {
                new agenciaViajes.Application.Domain.Entities.SaleProvider
                {
                    Id = id,
                    SaleId = id,
                    ProviderId = 2,
                    ReservationNumber = reservationNumber,
                    Provider = new ProviderEntity { Id = 2, Name = "AeroTravel", Acronym = "ATR" }
                }
            }
        };

        [Fact]
        public async Task Handle_WithNoSales_ReturnsEmptyList()
        {
            _saleRepository
                .GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>(), Arg.Any<SaleListFilters>())
                .Returns(new PagedResult<SaleListItem>([], 1, 25, 0));

            var result = await _handler.Handle(new GetSalesListQuery(), CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            result.Status.Should().Be(ResultConstants.SUCCESS_STATUS);
            result.Data.Should().NotBeNull();
            result.Data!.Items.Should().BeEmpty();
            await _saleRepository.Received(1).GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>(), Arg.Any<SaleListFilters>());
        }

        [Fact]
        public async Task Handle_WithSales_ReturnsMappedResponsesWithIndividualTotals()
        {
            var sales = new List<SaleEntity>
            {
                BuildSale(1, 5000m, "RES-001"),
                BuildSale(2, 8000m, "RES-002")
            };
            _saleRepository
                .GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>(), Arg.Any<SaleListFilters>())
                .Returns(new PagedResult<SaleListItem>([
                    new SaleListItem { Sale = sales[0], TotalPaid = 1000m, DisplayStatus = SaleDisplayStatus.Partial },
                    new SaleListItem { Sale = sales[1], TotalPaid = 0m, DisplayStatus = SaleDisplayStatus.Pending }
                ], 1, 25, 2));

            var result = await _handler.Handle(new GetSalesListQuery(), CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            result.Data.Should().NotBeNull();
            result.Data!.Items.Should().HaveCount(2);
            await _saleRepository.Received(1).GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>(), Arg.Any<SaleListFilters>());

            var first = result.Data.Items[0];
            first.Id.Should().Be(1);
            first.ClientName.Should().Be("Juan Pérez");
            first.ProviderName.Should().Be("AeroTravel");
            first.ReservationNumber.Should().Be("RES-001");
            first.Description.Should().Be("Venta RES-001");
            first.TotalAmount.Should().Be(5000m);
            first.ProfitPercentage.Should().Be(10m);
            first.ProfitAmount.Should().Be(500m);
            first.RequiredDeposit.Should().Be(1000m);
            first.TravelDate.Should().Be(new DateTime(2026, 9, 10, 12, 0, 0, DateTimeKind.Utc));
            first.Status.Should().Be("Pendiente");
            first.DisplayStatus.Should().Be(SaleDisplayStatus.Partial);
            first.Active.Should().BeTrue();
            first.TotalPaid.Should().Be(1000m);
            first.RemainingBalance.Should().Be(4000m);

            var second = result.Data.Items[1];
            second.Id.Should().Be(2);
            second.ClientName.Should().Be("Juan Pérez");
            second.ProviderName.Should().Be("AeroTravel");
            second.ReservationNumber.Should().Be("RES-002");
            second.TotalAmount.Should().Be(8000m);
            second.ProfitAmount.Should().Be(800m);
            second.TotalPaid.Should().Be(0m);
            second.RemainingBalance.Should().Be(8000m);
        }

        [Fact]
        public async Task Handle_WithIncludeInactive_PassesFlagToRepository()
        {
            _saleRepository
                .GetPageAsync(true, 2, 50, "res", Arg.Any<CancellationToken>(), Arg.Any<SaleListFilters>())
                .Returns(new PagedResult<SaleListItem>([], 2, 50, 0));

            var result = await _handler.Handle(new GetSalesListQuery(true, 2, 50, "res"), CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            await _saleRepository.Received(1).GetPageAsync(true, 2, 50, "res", Arg.Any<CancellationToken>(), Arg.Any<SaleListFilters>());
        }

        [Fact]
        public async Task Handle_WithInvalidFilters_ReturnsFailureWithoutQuerying()
        {
            var result = await _handler.Handle(new GetSalesListQuery(
                TravelDateFrom: new DateOnly(2026, 12, 31),
                TravelDateTo: new DateOnly(2026, 12, 1)), CancellationToken.None);

            result.IsSuccess.Should().BeFalse();
            await _saleRepository.DidNotReceiveWithAnyArgs().GetPageAsync(default, default, default, default, default);
        }

        [Theory]
        [InlineData(0, null)]
        [InlineData(-1, null)]
        [InlineData(null, "Desconocido")]
        [InlineData(null, "")]
        public async Task Handle_WithInvalidProviderOrStatus_RejectsRequest(int? providerId, string? status)
        {
            var result = await _handler.Handle(new GetSalesListQuery(ProviderId: providerId, Status: status), CancellationToken.None);

            result.IsSuccess.Should().BeFalse();
            await _saleRepository.DidNotReceiveWithAnyArgs().GetPageAsync(default, default, default, default, default);
        }

        [Fact]
        public async Task Handle_WithCombinedFilters_ForwardsAllFilters()
        {
            var from = new DateOnly(2026, 12, 9);
            var to = new DateOnly(2026, 12, 28);
            var filters = new SaleListFilters(from, to, 7, SaleDisplayStatus.NearCancellation);
            _saleRepository.GetPageAsync(false, 2, 10, "hotel", Arg.Any<CancellationToken>(), filters)
                .Returns(new PagedResult<SaleListItem>([], 2, 10, 0));

            var result = await _handler.Handle(
                new GetSalesListQuery(false, 2, 10, "hotel", from, to, 7, SaleDisplayStatus.NearCancellation),
                CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            await _saleRepository.Received(1).GetPageAsync(false, 2, 10, "hotel", Arg.Any<CancellationToken>(), filters);
        }
    }
}
