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
                .GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>())
                .Returns(new PagedResult<SaleEntity>([], 1, 25, 0));
            _saleRepository
                .GetPaidTotalsBySaleIdsAsync(Arg.Any<IReadOnlyCollection<int>>(), Arg.Any<CancellationToken>())
                .Returns(new Dictionary<int, decimal>());

            var result = await _handler.Handle(new GetSalesListQuery(), CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            result.Status.Should().Be(ResultConstants.SUCCESS_STATUS);
            result.Data.Should().NotBeNull();
            result.Data!.Items.Should().BeEmpty();
            await _saleRepository.Received(1).GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>());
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
                .GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>())
                .Returns(new PagedResult<SaleEntity>(sales, 1, 25, 2));
            _saleRepository
                .GetPaidTotalsBySaleIdsAsync(Arg.Any<IReadOnlyCollection<int>>(), Arg.Any<CancellationToken>())
                .Returns(new Dictionary<int, decimal> { [1] = 1000m });

            var result = await _handler.Handle(new GetSalesListQuery(), CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            result.Data.Should().NotBeNull();
            result.Data!.Items.Should().HaveCount(2);
            await _saleRepository.Received(1).GetPageAsync(false, 1, 25, null, Arg.Any<CancellationToken>());
            await _saleRepository.Received(1).GetPaidTotalsBySaleIdsAsync(
                Arg.Is<IReadOnlyCollection<int>>(ids => ids.Count == 2),
                Arg.Any<CancellationToken>());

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
                .GetPageAsync(true, 2, 50, "res", Arg.Any<CancellationToken>())
                .Returns(new PagedResult<SaleEntity>([], 2, 50, 0));
            _saleRepository
                .GetPaidTotalsBySaleIdsAsync(Arg.Any<IReadOnlyCollection<int>>(), Arg.Any<CancellationToken>())
                .Returns(new Dictionary<int, decimal>());

            var result = await _handler.Handle(new GetSalesListQuery(true, 2, 50, "res"), CancellationToken.None);

            result.IsSuccess.Should().BeTrue();
            await _saleRepository.Received(1).GetPageAsync(true, 2, 50, "res", Arg.Any<CancellationToken>());
        }
    }
}
