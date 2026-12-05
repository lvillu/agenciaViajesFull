using agenciaViajes.Application.Features.Sale.Common.Requests;
using FluentValidation;

namespace agenciaViajes.Application.Features.Sale.CreateSale
{
    public class CreateSaleValidator : AbstractValidator<CreateSaleRequest>
    {
        public CreateSaleValidator()
        {
            RuleFor(x => x.ClientId)
                .GreaterThan(0).WithMessage("Debe seleccionar un cliente");

            RuleFor(x => x.Providers)
                .NotEmpty().WithMessage("Debe seleccionar al menos un proveedor");

            RuleForEach(x => x.Providers)
                .ChildRules(provider =>
                {
                    provider.RuleFor(p => p.ProviderId)
                        .GreaterThan(0).WithMessage("El proveedor es inválido");
                });

            RuleFor(x => x.TotalAmount)
                .GreaterThan(0).WithMessage("El monto total debe ser mayor a 0");

            RuleFor(x => x.ExchangeRate)
                .NotNull().WithMessage("El tipo de cambio es requerido para reservas en dólares")
                .GreaterThan(0).WithMessage("El tipo de cambio debe ser mayor a 0")
                .When(x => x.IsDollar);

            RuleFor(x => x.CommissionableAmount)
                .GreaterThanOrEqualTo(0).WithMessage("El monto comisionable no puede ser negativo")
                .LessThanOrEqualTo(x => x.TotalAmount).WithMessage("El monto comisionable no puede superar el monto total")
                .When(x => x.CommissionableAmount.HasValue);

            RuleFor(x => x.TravelDate)
                .GreaterThanOrEqualTo(DateTime.Today).WithMessage("La fecha de viaje debe ser mayor o igual a hoy");

            RuleFor(x => x.ReturnDate)
                .GreaterThanOrEqualTo(x => x.TravelDate)
                .When(x => x.ReturnDate.HasValue)
                .WithMessage("La fecha de retorno debe ser mayor o igual a la fecha de viaje");

            RuleFor(x => x.FinalPaymentDueDate)
                .LessThanOrEqualTo(x => x.TravelDate)
                .When(x => x.FinalPaymentDueDate.HasValue)
                .WithMessage("La fecha de liquidación debe ser antes de la fecha de viaje");
        }
    }
}
