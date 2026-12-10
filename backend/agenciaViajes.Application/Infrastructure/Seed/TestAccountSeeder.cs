using agenciaViajes.Application.Infrastructure.Context;
using Microsoft.EntityFrameworkCore;
using UserEntity = agenciaViajes.Application.Domain.Entities.User;

namespace agenciaViajes.Application.Infrastructure.Seed;

/// <summary>
/// Siembra idempotente de las cuentas de prueba de la variante multi-cuenta.
/// Cada cuenta es un "owner" con su propio AccountId (Guid), por lo que ninguno
/// ve clientes, proveedores, ventas, pagos ni agencia del otro: el aislamiento
/// se resuelve desde el claim accountId del JWT.
///
/// Se activa con AppSettings:SeedTestAccounts=true (SEED_TEST_ACCOUNTS en
/// docker-compose). Cada arranque revisa si el usuario existe; si ya existe,
/// no se toca (no resetea contrasenas ni datos).
/// </summary>
public static class TestAccountSeeder
{
    private sealed record TestAccount(string UserName, string Password, string Name, string LastName, string Email);

    private static readonly TestAccount[] Accounts =
    [
        new("aluciov89", "123456", "Aluciov", "Prueba", "aluciov89@multicuentas.local"),
        new("AntoVillarreal", "AntoBebe2020!", "Anto", "Villarreal", "antovillarreal@multicuentas.local")
    ];

    public static async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken = default)
    {
        foreach (var account in Accounts)
        {
            var exists = await context.Users
                .AnyAsync(u => u.UserName == account.UserName, cancellationToken);

            if (exists)
            {
                Console.WriteLine($"[SEED] Cuenta '{account.UserName}' ya existe, se omite.");
                continue;
            }

            context.Users.Add(new UserEntity
            {
                Name = account.Name,
                LastName = account.LastName,
                UserName = account.UserName,
                Email = account.Email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(account.Password),
                Active = true,
                AccountId = Guid.NewGuid(),
                Role = "owner",
                FolioStart = 0, // 0 = sin configurar: el modal de bienvenida lo pide al primer login
                CreatedAt = DateTime.UtcNow
            });

            Console.WriteLine($"[SEED] Cuenta de prueba '{account.UserName}' creada con cuenta propia.");
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
