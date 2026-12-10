using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.Client.Common.Responses;
using MediatR;

namespace agenciaViajes.Application.Features.Client.GetClientsList
{
    public class GetClientsListHandler : IRequestHandler<GetClientsListQuery, Result<PagedResult<ClientResponse>>>
    {
        private readonly IClientRepository _clientRepository;

        public GetClientsListHandler(IClientRepository clientRepository)
        {
            _clientRepository = clientRepository;
        }

        public async Task<Result<PagedResult<ClientResponse>>> Handle(GetClientsListQuery request, CancellationToken cancellationToken)
        {
            var clients = await _clientRepository.GetPageAsync(
                request.IncludeInactive,
                request.Page,
                request.PageSize,
                request.SearchTerm,
                cancellationToken);

            var response = clients.Map(c => new ClientResponse
            {
                Id = c.Id,
                Name = c.Name,
                LastName = c.LastName,
                Address = c.Address,
                Phone = c.Phone,
                Email = c.Email,
                BirthDate = c.BirthDate,
                Active = c.Active
            });

            return Result<PagedResult<ClientResponse>>.Success(response);
        }
    }
}
