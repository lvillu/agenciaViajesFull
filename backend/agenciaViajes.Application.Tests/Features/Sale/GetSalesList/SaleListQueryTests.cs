using System.Reflection;
using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Infrastructure.Context;
using agenciaViajes.Application.Infrastructure.Persistance;
using agenciaViajes.Application.Domain.Shared;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using NSubstitute;
using PaymentEntity = agenciaViajes.Application.Domain.Entities.Payment;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Tests.Features.Sale.GetSalesList;

public class SaleListQueryTests
{
    private static readonly DateTime Today = new(2026, 12, 9, 0, 0, 0, DateTimeKind.Utc);
    private static readonly Guid TestAccount = Guid.NewGuid();

    private static IAccountService AccountService()
    {
        var accountService = Substitute.For<IAccountService>();
        accountService.AccountId.Returns(TestAccount);
        accountService.Role.Returns("owner");
        return accountService;
    }

    private static IOrderedQueryable<SaleListItem> Query(
        IQueryable<SaleEntity> sales,
        SaleListFilters? filters = null,
        bool includeInactive = false,
        string? search = null)
    {
        var method = typeof(SaleRepository).GetMethod("BuildListQuery", BindingFlags.NonPublic | BindingFlags.Static)!;
        return (IOrderedQueryable<SaleListItem>)method.Invoke(null, [sales, includeInactive, search, filters, Today])!;
    }

    private static SaleEntity Sale(int id, int days, decimal paid = 0, bool active = true) => new()
    {
        Id = id,
        Active = active,
        TotalAmount = 100,
        TravelDate = Today.AddDays(days).AddHours(23),
        Payments = [new PaymentEntity { Amount = paid }],
        SaleProviders = [new SaleProvider { ProviderId = 1 }, new SaleProvider { ProviderId = 2 }]
    };

    [Theory]
    [InlineData(-1, 0, SaleDisplayStatus.Cancelled)]
    [InlineData(0, 0, SaleDisplayStatus.Cancelled)]
    [InlineData(14, 1, SaleDisplayStatus.Cancelled)]
    [InlineData(15, 0, SaleDisplayStatus.NearCancellation)]
    [InlineData(19, 1, SaleDisplayStatus.NearCancellation)]
    [InlineData(20, 1, SaleDisplayStatus.Partial)]
    [InlineData(20, 0, SaleDisplayStatus.Pending)]
    [InlineData(-1, 100, SaleDisplayStatus.Paid)]
    [InlineData(15, 101, SaleDisplayStatus.Paid)]
    public void Classifies_using_utc_calendar_days_and_balance(int days, int paid, string expected)
    {
        var result = Query(new[] { Sale(1, days, paid) }.AsQueryable()).Single();
        result.DisplayStatus.Should().Be(expected);
    }

    [Fact]
    public void Handles_empty_payments_and_zero_total()
    {
        var noPayments = Sale(1, 20);
        noPayments.Payments = [];
        var zeroTotal = Sale(2, 0);
        zeroTotal.TotalAmount = 0;
        zeroTotal.Payments = [];

        var results = Query(new[] { noPayments, zeroTotal }.AsQueryable()).ToDictionary(x => x.Sale.Id);

        results[1].DisplayStatus.Should().Be(SaleDisplayStatus.Pending);
        results[2].DisplayStatus.Should().Be(SaleDisplayStatus.Paid);
    }

    [Fact]
    public void Filters_before_count_and_prioritizes_warning_before_pagination()
    {
        var sales = new[]
        {
            Sale(1, 19), Sale(2, 15), Sale(3, 16), Sale(4, 20),
            Sale(5, 14), Sale(6, 15, active: false), Sale(7, 15, paid: 100)
        };
        var filters = new SaleListFilters(DateOnly.FromDateTime(Today.AddDays(15)), DateOnly.FromDateTime(Today.AddDays(19)), 2, SaleDisplayStatus.NearCancellation);
        var query = Query(sales.AsQueryable(), filters);

        query.Count().Should().Be(3);
        query.Take(2).Select(item => item.Sale.Id).Should().Equal(2, 3);
        query.Skip(2).Take(2).Select(item => item.Sale.Id).Should().Equal(1);
        Query(sales.AsQueryable()).Select(item => item.Sale.Id).Should().Equal(2, 3, 1, 4, 7, 5);
        Query(sales.AsQueryable(), filters, includeInactive: true).Count().Should().Be(4);
        Query(sales.AsQueryable(), filters with { ProviderId = 3 }).Should().BeEmpty();
        Query(sales.AsQueryable(), filters with { TravelDateFrom = filters.TravelDateTo }).Select(x => x.Sale.Id).Should().Equal(1);
    }

    [Fact]
    public void Combined_filters_and_page_translate_to_postgresql()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=translation_only;Username=test;Password=test")
            .Options;
        using var context = new AppDbContext(options, AccountService());
        var sales = context.Sales.AsNoTracking().Include(s => s.Client)
            .Include(s => s.SaleProviders).ThenInclude(sp => sp.Provider);
        var filters = new SaleListFilters(DateOnly.FromDateTime(Today), DateOnly.FromDateTime(Today.AddDays(19)), 2, SaleDisplayStatus.NearCancellation);

        var sql = Query(sales, filters, search: "hotel").Skip(2).Take(2).ToQueryString();

        sql.Should().Contain("ILIKE").And.Contain("EXISTS").And.Contain("sum(")
            .And.Contain("CASE").And.Contain("ORDER BY").And.Contain("LIMIT").And.Contain("OFFSET");
    }
}
