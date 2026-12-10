import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./apiClient', () => ({ apiClient: { get: vi.fn() } }));

import { apiClient } from './apiClient';
import { SALE_ENDPOINTS } from '@/lib/constants';
import { saleService } from './saleService';

describe('getAll', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it('envía los filtros al Gateway y devuelve los datos', async () => {
    const page = { items: [], page: 1, pageSize: 25, totalCount: 0 };
    vi.mocked(apiClient.get).mockResolvedValue({ data: { isSuccess: true, data: page } });
    const request = {
      travelDateFrom: '2026-01-01',
      travelDateTo: '2026-12-31',
      providerId: 7,
      status: 'Por Cancelar' as const,
    };
    expect(await saleService.getAll(request)).toEqual(page);
    expect(apiClient.get).toHaveBeenCalledWith(SALE_ENDPOINTS.LIST, {
      params: { ...request, includeInactive: false },
    });
  });

  it('rechaza respuestas fallidas', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { isSuccess: false, message: 'Filtros inválidos' } });
    await expect(saleService.getAll()).rejects.toThrow('Filtros inválidos');
  });

  it('omite filtros indefinidos incluso si se proporcionan explícitamente', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { isSuccess: true, data: {} } });
    await saleService.getAll({ travelDateFrom: undefined, travelDateTo: undefined, providerId: undefined, status: undefined });
    expect(apiClient.get).toHaveBeenCalledWith(SALE_ENDPOINTS.LIST, {
      params: { includeInactive: false },
    });
  });
});

describe('calculateRequiredDeposit', () => {
  it('calculates the provider deposit in USD using the MXN equivalent and exchange rate', () => {
    expect(saleService.calculateRequiredDeposit(123.45, 15, 20.55)).toBe(18.52);
  });

  it('keeps MXN deposits on the existing percentage calculation', () => {
    expect(saleService.calculateRequiredDeposit(10000, 15)).toBe(1500);
  });
});
