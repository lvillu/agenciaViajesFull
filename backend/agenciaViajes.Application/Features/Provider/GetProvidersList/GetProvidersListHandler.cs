using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Provider.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Provider.GetProvidersList
{
    public class GetProvidersListHandler : IRequestHandler<GetProvidersListQuery, Result<PagedResult<ProviderResponse>>>
    {
        private readonly IProviderRepository _providerRepository;

        public GetProvidersListHandler(IProviderRepository providerRepository)
        {
            _providerRepository = providerRepository;
        }

        public async Task<Result<PagedResult<ProviderResponse>>> Handle(GetProvidersListQuery request, CancellationToken cancellationToken)
        {
            var providers = await _providerRepository.GetPageAsync(
                request.IncludeInactive,
                request.Page,
                request.PageSize,
                request.SearchTerm,
                cancellationToken);

            var response = providers.Map(p => new ProviderResponse
            {
                Id = p.Id,
                Name = p.Name,
                Acronym = p.Acronym,
                Email = p.Email,
                Phone = p.Phone,
                ProviderContactName = p.ProviderContactName,
                DepositPercentage = p.DepositPercentage,
                FinalPaymentDaysBefore = p.FinalPaymentDaysBefore,
                ProfitPercentage = p.ProfitPercentage,
                Active = p.Active
            });

            return Result<PagedResult<ProviderResponse>>.Success(response);
        }
    }
}
