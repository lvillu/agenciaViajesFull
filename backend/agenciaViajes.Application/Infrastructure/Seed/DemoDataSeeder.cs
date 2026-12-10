using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Infrastructure.Context;
using Microsoft.EntityFrameworkCore;

namespace agenciaViajes.Application.Infrastructure.Seed;

/// <summary>
/// Datos de demostración para las cuentas de prueba multi-cuenta: clientes,
/// proveedores y ~10 reservas repartidas entre las dos cuentas, con estatus
/// derivados variados (Liquidado, Pago Parcial, Pendiente, Por Cancelar,
/// Cancelada), pagos de los tres tipos (Anticipo, Abono, Liquidación) y 4
/// reservas en USD para probar la conversión a MXN.
///
/// Las fechas se calculan relativas al día de ejecución: las reservas se
/// reparten en los últimos 10 meses (para los gráficos de 12 meses del
/// dashboard) y las fechas de viaje/pago final caen alrededor del año en curso
/// (una vence este mes, otra en los próximos días) para ejercitar los avisos
/// del dashboard.
///
/// Idempotente: si el cliente marcador de la persona ya existe, no hace nada.
/// </summary>
public static class DemoDataSeeder
{
    private sealed record SeedClient(string Name, string LastName, string Phone, string Email, DateOnly BirthDate);

    private sealed record SeedProvider(
        string Name, string Acronym, string Email, string Contact,
        decimal DepositPercentage, int FinalPaymentDaysBefore, decimal ProfitPercentage);

    private sealed record SeedPayment(
        PaymentType Type, int DaysAgo, decimal Amount, decimal? ExchangeRate, string Notes);

    private sealed record SeedSale(
        string Code,
        int Client,
        int Provider,
        string Description,
        decimal Total,
        bool IsDollar,
        decimal ProfitPercentage,
        decimal? CommissionableAmount,
        decimal? RequiredDeposit,
        int CreatedMonthsAgo,
        int TravelInDays,
        int ReturnInDays,
        // null = vence el último día del mes en curso (alimenta
        // "próximos vencimientos" del dashboard en cualquier fecha).
        int? FinalDueInDays,
        string Status,
        SeedPayment[] Payments);

    private static readonly SeedClient[] ClientsA =
    [
        new("María Fernanda", "López García", "+525512345678", "demo.a.01@demo.local", new(1988, 4, 12)),
        new("Jorge", "Ramírez Soto", "+525587654321", "demo.a.02@demo.local", new(1979, 11, 3)),
        new("Ana Sofía", "Torres Núñez", "+525511223344", "demo.a.03@demo.local", new(1995, 7, 21))
    ];

    private static readonly SeedProvider[] ProvidersA =
    [
        new("Aeroméxico", "AMX", "ventas@aeromexico.demo", "Karla Domínguez", 30, 7, 12),
        new("Hotel Riu Palace", "RIU", "reservas@riupalace.demo", "Mario Estrada", 40, 10, 10),
        new("Xcaret Tours", "XCT", "grupos@xcaret.demo", "Lucía Paredes", 25, 5, 15)
    ];

    private static readonly SeedSale[] SalesA =
    [
        new("DEMO-A01", 0, 0, "Cancún todo incluido (2 adultos)", 32500, false, 12, 28000, 8000, 10, 20, 27, 10,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 300, 8000, null, "Anticipo 25% al confirmar"),
                new(PaymentType.Abono, 200, 12000, null, "Abono a meses sin intereses"),
                new(PaymentType.Liquidacion, 120, 12500, null, "Liquidación final")
            ]),
        new("DEMO-A02", 1, 1, "Riviera Maya primavera", 18900, false, 10, null, 5000, 8, 95, 102, null,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 240, 5000, null, "Anticipo al reservar"),
                new(PaymentType.Abono, 100, 3000, null, "Abono parcial")
            ]),
        new("DEMO-A03", 2, 0, "Los Cabos escapada", 1250, true, 15, null, 400, 6, 150, 157, 45,
            "Pendiente", []),
        new("DEMO-A04", 0, 2, "Xcaret + hoteles", 15800, false, 8, null, 4000, 4, 17, 21, 10,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 90, 4000, null, "Anticipo tour + traslados")
            ]),
        new("DEMO-A05", 1, 1, "Europa 10 días (Madrid - París)", 3400, true, 18, 3200, 1000, 2, 70, 80, 30,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 60, 1000, 18.60m, "Anticipo en USD"),
                new(PaymentType.Abono, 35, 1200, 19.10m, "Abono en USD"),
                new(PaymentType.Liquidacion, 10, 1200, 19.40m, "Liquidación en USD")
            ]),
        new("DEMO-A06", 2, 0, "Puerto Vallarta fin de semana", 9800, false, 10, null, 3000, 1, 11, 14, 3,
            "Cancelada", [])
    ];

    private static readonly SeedClient[] ClientsB =
    [
        new("Luis Ángel", "Mendoza Rivas", "+525544332211", "demo.b.01@demo.local", new(1983, 2, 8)),
        new("Paulina", "Herrera Cruz", "+525599887766", "demo.b.02@demo.local", new(1990, 9, 30)),
        new("Diego", "Navarro Peña", "+525566778899", "demo.b.03@demo.local", new(1975, 12, 15))
    ];

    private static readonly SeedProvider[] ProvidersB =
    [
        new("Volaris", "VLR", "agencias@volaris.demo", "Sofía Aguilar", 30, 7, 11),
        new("Iberostar Cancún", "IBE", "reservas@iberostar.demo", "Raúl Cordero", 35, 8, 13),
        new("Turismo Mágico", "TMG", "operaciones@magico.demo", "Elsa Fuentes", 20, 5, 9)
    ];

    private static readonly SeedSale[] SalesB =
    [
        new("DEMO-B01", 0, 1, "Cancún luna de miel", 42000, false, 14, null, 12000, 9, 38, 45, 25,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 270, 12000, null, "Anticipo al confirmar"),
                new(PaymentType.Liquidacion, 150, 30000, null, "Liquidación final")
            ]),
        new("DEMO-B02", 1, 0, "New York compras", 2800, true, 16, 2600, 700, 5, 120, 127, null,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 140, 700, 18.75m, "Anticipo en USD"),
                new(PaymentType.Abono, 55, 900, 19.05m, "Abono en USD")
            ]),
        new("DEMO-B03", 2, 2, "Chiapas aventura", 14500, false, 9, null, 3500, 3, 190, 197, 70,
            "Pendiente", []),
        new("DEMO-B04", 0, 1, "Islas Marietas", 1650, true, 11, null, 500, 1, 12, 16, 18,
            "Confirmada",
            [
                new(PaymentType.Anticipo, 20, 500, 18.90m, "Anticipo en USD"),
                new(PaymentType.Liquidacion, 6, 1150, 19.15m, "Liquidación en USD")
            ])
    ];

    /// <summary>Siembra el set demo de la persona ("A" o "B"). Devuelve cuántas reservas creó.</summary>
    public static async Task<int> SeedAsync(
        AppDbContext context,
        Guid accountId,
        string persona,
        CancellationToken cancellationToken = default)
    {
        var (clients, providers, sales) = persona switch
        {
            "A" => (ClientsA, ProvidersA, SalesA),
            "B" => (ClientsB, ProvidersB, SalesB),
            _ => throw new ArgumentOutOfRangeException(nameof(persona), persona, "Persona demo desconocida")
        };

        var markerEmail = clients[0].Email;
        var alreadySeeded = await context.Clients
            .IgnoreQueryFilters()
            .AnyAsync(c => c.AccountId == accountId && c.Email == markerEmail, cancellationToken);
        if (alreadySeeded)
        {
            Console.WriteLine($"[SEED] Demo de la cuenta {persona} ya existe, se omite.");
            return 0;
        }

        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1, 10, 0, 0, DateTimeKind.Utc);
        var monthEnd = new DateTime(
            now.Year, now.Month, DateTime.DaysInMonth(now.Year, now.Month), 18, 0, 0, DateTimeKind.Utc);

        var clientEntities = clients
            .Select(c => new Client
            {
                Name = c.Name,
                LastName = c.LastName,
                Address = "Av. Reforma 222, CDMX",
                Phone = c.Phone,
                Email = c.Email,
                BirthDate = c.BirthDate,
                Active = true,
                AccountId = accountId
            })
            .ToList();

        var providerEntities = providers
            .Select(p => new Provider
            {
                Name = p.Name,
                Acronym = p.Acronym,
                Email = p.Email,
                Phone = "+525580001234",
                ProviderContactName = p.Contact,
                DepositPercentage = p.DepositPercentage,
                FinalPaymentDaysBefore = p.FinalPaymentDaysBefore,
                ProfitPercentage = p.ProfitPercentage,
                Active = true,
                AccountId = accountId
            })
            .ToList();

        context.Clients.AddRange(clientEntities);
        context.Providers.AddRange(providerEntities);
        await context.SaveChangesAsync(cancellationToken);

        // Folios de pago: continúan la secuencia de la cuenta para no chocar
        // con el índice único (account_id, folio_number).
        var lastFolio = await context.Payments
            .IgnoreQueryFilters()
            .Where(p => p.AccountId == accountId)
            .MaxAsync(p => (int?)p.FolioNumber, cancellationToken) ?? 0;
        var nextFolio = lastFolio + 1;

        var saleEntities = new List<Sale>();
        foreach (var seed in sales)
        {
            var createdAt = monthStart.AddMonths(-seed.CreatedMonthsAgo).AddDays(3);
            var travelDate = now.Date.AddDays(seed.TravelInDays).AddHours(12);
            var returnDate = now.Date.AddDays(seed.ReturnInDays).AddHours(12);
            var finalDueDate = seed.FinalDueInDays is { } days
                ? now.Date.AddDays(days).AddHours(18)
                : monthEnd;

            var sale = new Sale
            {
                ClientId = clientEntities[seed.Client].Id,
                Description = seed.Description,
                TotalAmount = seed.Total,
                IsDollar = seed.IsDollar,
                ProfitPercentage = seed.ProfitPercentage,
                CommissionableAmount = seed.CommissionableAmount,
                RequiredDeposit = seed.RequiredDeposit,
                FinalPaymentDueDate = finalDueDate,
                TravelDate = travelDate,
                ReturnDate = returnDate,
                Status = seed.Status,
                Active = true,
                AccountId = accountId,
                CreatedAt = createdAt,
                SaleProviders =
                [
                    new SaleProvider
                    {
                        ProviderId = providerEntities[seed.Provider].Id,
                        ReservationNumber = seed.Code,
                        CreatedAt = createdAt
                    }
                ],
                Payments = seed.Payments
                    .Select(payment => new Payment
                    {
                        FolioNumber = nextFolio++,
                        PaymentType = payment.Type,
                        PaymentDate = now.AddDays(-payment.DaysAgo).Date.AddHours(11),
                        Amount = payment.Amount,
                        ExchangeRate = payment.ExchangeRate,
                        AmountMXN = payment.ExchangeRate is { } rate
                            ? Math.Round(payment.Amount * rate, 2)
                            : null,
                        Notes = payment.Notes,
                        AccountId = accountId,
                        CreatedAt = now.AddDays(-payment.DaysAgo).Date.AddHours(11)
                    })
                    .ToList()
            };

            saleEntities.Add(sale);
        }

        context.Sales.AddRange(saleEntities);
        await context.SaveChangesAsync(cancellationToken);

        Console.WriteLine(
            $"[SEED] {saleEntities.Count} reservas demo ({persona}) con {saleEntities.Sum(s => s.Payments!.Count)} pagos.");

        return saleEntities.Count;
    }
}
