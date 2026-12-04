using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Infrastructure.Context;
using Microsoft.EntityFrameworkCore;

namespace agenciaViajes.Application.Infrastructure.Persistance
{
    public class ClientRepository : IClientRepository
    {
        private readonly AppDbContext _context;

        public ClientRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<PagedResult<Client>> GetPageAsync(
            bool includeInactive,
            int page,
            int pageSize,
            string? searchTerm,
            CancellationToken cancellationToken = default)
        {
            var pagination = PaginationParameters.Normalize(page, pageSize);
            var query = _context.Clients.AsNoTracking().AsQueryable();

            if (!includeInactive)
            {
                query = query.Where(c => c.Active);
            }

            if (!string.IsNullOrWhiteSpace(searchTerm))
            {
                var pattern = $"%{searchTerm.Trim()}%";
                query = query.Where(c =>
                    EF.Functions.ILike(c.Name, pattern)
                    || EF.Functions.ILike(c.LastName, pattern)
                    || c.Email != null && EF.Functions.ILike(c.Email, pattern)
                    || EF.Functions.ILike(c.Phone, pattern)
                    || c.Address != null && EF.Functions.ILike(c.Address, pattern));
            }

            var totalCount = await query.CountAsync(cancellationToken);
            var items = await query
                .OrderBy(c => c.LastName)
                .ThenBy(c => c.Name)
                .ThenBy(c => c.Id)
                .Skip(pagination.Offset)
                .Take(pagination.PageSize)
                .ToListAsync(cancellationToken);

            return new PagedResult<Client>(items, pagination.Page, pagination.PageSize, totalCount);
        }

        public async Task<Client?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
        {
            return await _context.Clients
                .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        }

        public async Task<Client> CreateAsync(Client client, CancellationToken cancellationToken = default)
        {
            _context.Clients.Add(client);
            await _context.SaveChangesAsync(cancellationToken);
            return client;
        }

        public async Task<Client> UpdateAsync(Client client, CancellationToken cancellationToken = default)
        {
            _context.Clients.Update(client);
            await _context.SaveChangesAsync(cancellationToken);
            return client;
        }

        public async Task<bool> DeleteAsync(int id, CancellationToken cancellationToken = default)
        {
            var client = await GetByIdAsync(id, cancellationToken);
            
            if (client == null)
                return false;

            // Eliminación lógica
            client.Active = false;
            await _context.SaveChangesAsync(cancellationToken);
            
            return true;
        }

        public async Task<bool> ExistsByEmailAsync(string? email, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrEmpty(email))
                return false;

            var query = _context.Clients.Where(c => c.Email != null && c.Email.ToLower() == email.ToLower());

            if (excludeId.HasValue)
            {
                query = query.Where(c => c.Id != excludeId.Value);
            }

            return await query.AnyAsync(cancellationToken);
        }
    }
}
