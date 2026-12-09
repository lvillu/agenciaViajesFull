using agenciaViajes.Application.Domain.Entities;

namespace agenciaViajes.Application.Domain.Repositories;

public sealed record SaleListFilters(
    DateOnly? TravelDateFrom = null,
    DateOnly? TravelDateTo = null,
    int? ProviderId = null,
    string? Status = null);

public sealed class SaleListItem
{
    public required Sale Sale { get; init; }
    public decimal TotalPaid { get; init; }
    public required string DisplayStatus { get; init; }
}

public static class SaleDisplayStatus
{
    public const string Pending = "Pendiente";
    public const string Partial = "Pago Parcial";
    public const string Paid = "Liquidado";
    public const string Cancelled = "Cancelada";
    public const string NearCancellation = "Por Cancelar";

    public static bool IsValid(string status) =>
        status is Pending or Partial or Paid or Cancelled or NearCancellation;
}
