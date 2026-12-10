using System.Diagnostics;
using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Infrastructure.Context;
using agenciaViajes.Application.Infrastructure.Persistance;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using NSubstitute;
using ClientEntity = agenciaViajes.Application.Domain.Entities.Client;
using PaymentEntity = agenciaViajes.Application.Domain.Entities.Payment;
using ProviderEntity = agenciaViajes.Application.Domain.Entities.Provider;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Tests.Features.Sale.GetSalesList;

public sealed class PostgresContainerFactAttribute : FactAttribute
{
    public PostgresContainerFactAttribute()
    {
        if (Environment.GetEnvironmentVariable("RUN_POSTGRES_CONTAINER_TESTS") != "1")
            Skip = "Set RUN_POSTGRES_CONTAINER_TESTS=1 to run the isolated Docker PostgreSQL test.";
    }
}

public class SaleListPostgresTests
{
    private static readonly Guid TestAccount = Guid.NewGuid();

    private static IAccountService AccountService()
    {
        var accountService = Substitute.For<IAccountService>();
        accountService.AccountId.Returns(TestAccount);
        accountService.Role.Returns("owner");
        return accountService;
    }

    [PostgresContainerFact]
    public async Task GetPage_filters_and_paginates_against_postgresql()
    {
        var name = $"sale-list-test-{Guid.NewGuid():N}";
        var started = false;
        try
        {
            await Docker("run", "--pull=never", "--rm", "-d", "--name", name,
                "-e", "POSTGRES_USER=sale_test", "-e", "POSTGRES_PASSWORD=sale_test",
                "-e", "POSTGRES_DB=sale_test", "-p", "127.0.0.1::5432", "postgres:16-alpine");
            started = true;

            var ready = false;
            for (var attempt = 0; attempt < 60 && !ready; attempt++)
            {
                var result = await RunDocker("exec", name, "pg_isready", "-U", "sale_test", "-d", "sale_test");
                ready = result.ExitCode == 0;
                if (!ready) await Task.Delay(1000);
            }
            ready.Should().BeTrue("the isolated PostgreSQL container must become ready");
            var portText = await Docker("port", name, "5432/tcp");
            var port = int.Parse(portText.Trim().Split(':').Last());
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseNpgsql($"Host=127.0.0.1;Port={port};Database=sale_test;Username=sale_test;Password=sale_test;Pooling=false")
                .Options;
            await using var context = new AppDbContext(options, AccountService());
            await context.Database.EnsureCreatedAsync();

            var accountId = AccountService().AccountId;
            var client = new ClientEntity { Name = "Cliente", LastName = "Prueba", Phone = "123", Active = true, AccountId = accountId };
            var primary = new ProviderEntity { Name = "Principal", Acronym = "PRI", Email = "primary@example.test", Phone = "123", ProviderContactName = "Contacto", Active = true, AccountId = accountId };
            var other = new ProviderEntity { Name = "Hotel secundario", Acronym = "SEC", Email = "other@example.test", Phone = "123", ProviderContactName = "Contacto", Active = true, AccountId = accountId };
            var today = DateTime.UtcNow.Date;
            SaleEntity Create(string description, int days, decimal[] payments, bool active = true) => new()
            {
                Client = client,
                Active = active,
                Description = description,
                Status = "original",
                TotalAmount = 100,
                AccountId = accountId,
                TravelDate = today.AddDays(days).AddHours(23),
                SaleProviders = [new SaleProvider { Provider = primary }, new SaleProvider { Provider = other }],
                Payments = payments.Select((amount, index) => new PaymentEntity
                {
                    FolioNumber = int.Parse(description.Split('-').Last()) * 10 + index,
                    Amount = amount,
                    PaymentDate = today,
                    AccountId = accountId
                }).ToList()
            };

            var day14 = Create("hotel-1", 14, [20]);
            var day15 = Create("hotel-2", 15, []);
            var day19 = Create("hotel-3", 19, [10, 20]);
            var day20 = Create("hotel-4", 20, [20]);
            var paid = Create("hotel-5", 15, [100]);
            var inactive = Create("hotel-6", 15, [], false);
            var noSearch = Create("otro-7", 16, []);
            context.Sales.AddRange(day14, day15, day19, day20, paid, inactive, noSearch);
            await context.SaveChangesAsync();
            context.ChangeTracker.Clear();

            var repository = new SaleRepository(context, AccountService());
            var all = await repository.GetPageAsync(false, 1, 25, null);
            all.TotalCount.Should().Be(6);
            all.Items.Select(x => x.Sale.Id).Should().Equal(day15.Id, noSearch.Id, day19.Id, day20.Id, paid.Id, day14.Id);
            all.Items.ToDictionary(x => x.Sale.Id, x => x.DisplayStatus).Should().Contain(new Dictionary<int, string>
            {
                [day14.Id] = SaleDisplayStatus.Cancelled,
                [day15.Id] = SaleDisplayStatus.NearCancellation,
                [day19.Id] = SaleDisplayStatus.NearCancellation,
                [day20.Id] = SaleDisplayStatus.Partial,
                [paid.Id] = SaleDisplayStatus.Paid
            });
            all.Items.Single(x => x.Sale.Id == day19.Id).TotalPaid.Should().Be(30);
            all.Items.Single(x => x.Sale.Id == day19.Id).Sale.Status.Should().Be("original");

            var filters = new SaleListFilters(DateOnly.FromDateTime(today.AddDays(15)), DateOnly.FromDateTime(today.AddDays(19)), other.Id, SaleDisplayStatus.NearCancellation);
            var first = await repository.GetPageAsync(false, 1, 1, "hotel-", filters: filters);
            var second = await repository.GetPageAsync(false, 2, 1, "hotel-", filters: filters);
            first.TotalCount.Should().Be(2);
            second.TotalCount.Should().Be(2);
            first.Items.Should().ContainSingle(x => x.Sale.Id == day15.Id);
            second.Items.Should().ContainSingle(x => x.Sale.Id == day19.Id);
            var inclusive = await repository.GetPageAsync(true, 1, 25, "hotel-", filters: filters);
            inclusive.TotalCount.Should().Be(3);
            var lastDayOnly = await repository.GetPageAsync(false, 1, 25, "hotel-",
                filters: filters with { TravelDateFrom = filters.TravelDateTo });
            lastDayOnly.Items.Should().ContainSingle(x => x.Sale.Id == day19.Id);
            var wrongProvider = await repository.GetPageAsync(false, 1, 25, "hotel-", filters: filters with { ProviderId = other.Id + 1000 });
            wrongProvider.TotalCount.Should().Be(0);
        }
        finally
        {
            var removed = await RunDocker("rm", "-f", name);
            if (started && removed.ExitCode != 0)
                throw new InvalidOperationException($"Could not remove test container {name}: {removed.Output}");
        }
    }

    private static async Task<string> Docker(params string[] args)
    {
        var result = await RunDocker(args);
        if (result.ExitCode != 0)
            throw new InvalidOperationException($"Docker command failed: {result.Output}");
        return result.Output;
    }

    private static async Task<(int ExitCode, string Output)> RunDocker(params string[] args)
    {
        var start = new ProcessStartInfo("docker") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var arg in args) start.ArgumentList.Add(arg);
        using var process = Process.Start(start) ?? throw new InvalidOperationException("Could not start Docker.");
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEndAsync();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        try
        {
            await process.WaitForExitAsync(timeout.Token);
        }
        catch (OperationCanceledException)
        {
            process.Kill(entireProcessTree: true);
            throw new TimeoutException("Docker command timed out.");
        }
        return (process.ExitCode, (await stdout) + (await stderr));
    }
}
