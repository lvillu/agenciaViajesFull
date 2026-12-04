using agenciaViajes.Application.Domain.Entities;
using SaleEntity = agenciaViajes.Application.Domain.Entities.Sale;

namespace agenciaViajes.Application.Features.Dashboard.Common.Responses
{
    public static class DashboardSaleItemMapper
    {
        public static DashboardSaleItem Map(SaleEntity sale)
        {
            var totalPaid = sale.Payments?.Sum(payment => payment.Amount) ?? 0;
            var firstProvider = sale.SaleProviders.FirstOrDefault();

            return new DashboardSaleItem
            {
                Id = sale.Id,
                ClientName = sale.Client != null ? $"{sale.Client.Name} {sale.Client.LastName}" : null,
                ProviderName = firstProvider?.Provider?.Name ?? sale.Provider?.Name,
                ReservationNumber = firstProvider?.ReservationNumber ?? sale.ReservationNumber,
                Description = sale.Description,
                TotalAmount = sale.TotalAmount,
                IsDollar = sale.IsDollar,
                TotalPaid = totalPaid,
                RemainingBalance = sale.TotalAmount - totalPaid,
                FinalPaymentDueDate = sale.FinalPaymentDueDate,
                TravelDate = sale.TravelDate
            };
        }
    }
}
