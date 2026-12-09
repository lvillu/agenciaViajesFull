import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

vi.mock('@/services/saleService', () => ({
  saleService: {
    getAll: vi.fn(),
    getByIdWithTotals: vi.fn(),
    delete: vi.fn(),
  },
}));

import { saleService } from '@/services/saleService';
import { SaleListFilters } from '@/types/sale';
import { useSales, useSale } from './useSales';

const mocked = saleService as unknown as Record<string, ReturnType<typeof vi.fn>>;

const buildSale = (id: number) => ({
  id,
  reservationNumber: `RES-2026-${String(id).padStart(3, '0')}`,
  clientId: 1,
  providerId: 1,
  totalAmount: 1000 * id,
  active: true,
});

const buildPage = (items: ReturnType<typeof buildSale>[]) => ({
  items,
  page: 1,
  pageSize: 25,
  totalCount: items.length,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useSales', () => {
  beforeEach(() => {
    Object.values(mocked).forEach((fn) => fn.mockReset());
    mocked.getAll.mockResolvedValue(buildPage([buildSale(1), buildSale(2)]));
  });

  it('carga ventas al montar', async () => {
    const { result } = renderHook(() => useSales());

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.sales).toHaveLength(2);
    expect(result.current.error).toBeNull();
    expect(mocked.getAll).toHaveBeenCalledWith({
      page: 1,
      pageSize: 25,
      searchTerm: '',
      includeInactive: false,
    });
  });

  it('respeta includeInactive al montar', async () => {
    renderHook(() => useSales({ includeInactive: true }));

    await waitFor(() => expect(mocked.getAll).toHaveBeenCalledWith({
      page: 1,
      pageSize: 25,
      searchTerm: '',
      includeInactive: true,
    }));
  });

  it('propaga filtros y los omite al quitarlos', async () => {
    const filters: SaleListFilters = {
      travelDateFrom: '2026-01-01',
      travelDateTo: '2026-12-31',
      providerId: 7,
      status: 'Pago Parcial',
    };
    const { rerender } = renderHook(
      ({ options }: { options: SaleListFilters }) => useSales({ ...options, page: 2, pageSize: 10, searchTerm: 'viaje' }),
      { initialProps: { options: filters } },
    );
    await waitFor(() => expect(mocked.getAll).toHaveBeenLastCalledWith({
      page: 2, pageSize: 10, searchTerm: 'viaje', includeInactive: false, ...filters,
    }));

    rerender({ options: {} });
    await waitFor(() => expect(mocked.getAll).toHaveBeenLastCalledWith({
      page: 2, pageSize: 10, searchTerm: 'viaje', includeInactive: false,
    }));
  });

  it('oculta resultados anteriores y descarta respuestas y errores fuera de orden', async () => {
    const old = deferred<ReturnType<typeof buildPage>>();
    const middle = deferred<ReturnType<typeof buildPage>>();
    const latest = deferred<ReturnType<typeof buildPage>>();
    mocked.getAll
      .mockResolvedValueOnce(buildPage([buildSale(1)]))
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(middle.promise)
      .mockReturnValueOnce(latest.promise);
    const { result, rerender } = renderHook(
      ({ providerId }: { providerId?: number }) => useSales({ providerId }),
      { initialProps: {} },
    );
    await waitFor(() => expect(result.current.sales[0]?.id).toBe(1));

    rerender({ providerId: 2 });
    expect(result.current.sales).toEqual([]);
    expect(result.current.loading).toBe(true);
    rerender({ providerId: 3 });
    rerender({ providerId: 4 });

    await act(async () => {
      latest.resolve(buildPage([buildSale(4)]));
      await latest.promise;
    });
    expect(result.current.sales[0]?.id).toBe(4);
    expect(result.current.loading).toBe(false);
    await act(async () => {
      old.resolve(buildPage([buildSale(2)]));
      middle.reject(new Error('error obsoleto'));
      await Promise.allSettled([old.promise, middle.promise]);
    });
    expect(result.current.sales[0]?.id).toBe(4);
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('un error del filtro actual no conserva resultados de otro filtro', async () => {
    mocked.getAll.mockResolvedValueOnce(buildPage([buildSale(1)]))
      .mockRejectedValueOnce(new Error('falló el filtro'));
    const { result, rerender } = renderHook(
      ({ providerId }: { providerId?: number }) => useSales({ providerId }),
      { initialProps: {} },
    );
    await waitFor(() => expect(result.current.sales).toHaveLength(1));
    rerender({ providerId: 2 });
    await waitFor(() => expect(result.current.error).toBe('falló el filtro'));
    expect(result.current.sales).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it('mantiene loading hasta que termine el último refresco del mismo filtro', async () => {
    const old = deferred<ReturnType<typeof buildPage>>();
    const latest = deferred<ReturnType<typeof buildPage>>();
    mocked.getAll.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
    const { result } = renderHook(() => useSales({ status: 'Pendiente' }));
    act(() => { void result.current.fetchSales(); });
    await act(async () => {
      old.resolve(buildPage([buildSale(1)]));
      await old.promise;
    });
    expect(result.current.loading).toBe(true);
    expect(result.current.sales).toEqual([]);
    await act(async () => {
      latest.resolve(buildPage([buildSale(2)]));
      await latest.promise;
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.sales[0]?.id).toBe(2);
  });

  it('refresca con los filtros actuales si cambian durante una eliminación', async () => {
    const deletion = deferred<void>();
    mocked.delete.mockReturnValue(deletion.promise);
    const { result, rerender } = renderHook(
      ({ providerId }: { providerId?: number }) => useSales({ providerId }),
      { initialProps: { providerId: 1 } },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    let deleting!: Promise<boolean>;
    act(() => { deleting = result.current.deleteSale(1); });
    rerender({ providerId: 2 });
    await waitFor(() => expect(mocked.getAll).toHaveBeenLastCalledWith({
      page: 1, pageSize: 25, searchTerm: '', includeInactive: false, providerId: 2,
    }));
    await act(async () => {
      deletion.resolve();
      expect(await deleting).toBe(true);
    });
    expect(mocked.getAll).toHaveBeenCalledTimes(3);
    expect(mocked.getAll).toHaveBeenLastCalledWith({
      page: 1, pageSize: 25, searchTerm: '', includeInactive: false, providerId: 2,
    });
  });

  it('deleteSale elimina de la lista y retorna true', async () => {
    const { result } = renderHook(() => useSales());
    await waitFor(() => expect(result.current.loading).toBe(false));

    mocked.delete.mockResolvedValue(undefined);
    mocked.getAll.mockResolvedValue(buildPage([buildSale(2)]));

    let ok = false;
    await act(async () => {
      ok = await result.current.deleteSale(1);
    });

    expect(ok).toBe(true);
    expect(result.current.sales).toHaveLength(1);
    expect(result.current.sales[0].id).toBe(2);
  });

  it('deleteSale con error retorna false y expone el mensaje', async () => {
    const { result } = renderHook(() => useSales());
    await waitFor(() => expect(result.current.loading).toBe(false));

    mocked.delete.mockRejectedValue(new Error('venta con pagos'));

    let ok = true;
    await act(async () => {
      ok = await result.current.deleteSale(3);
    });

    expect(ok).toBe(false);
    expect(result.current.error).toBe('venta con pagos');
  });
});

describe('useSale', () => {
  beforeEach(() => {
    Object.values(mocked).forEach((fn) => fn.mockReset());
  });

  it('carga la venta con totales por id', async () => {
    const conTotales = { ...buildSale(5), totalPaid: 500, remainingBalance: 4500 };
    mocked.getByIdWithTotals.mockResolvedValue(conTotales);

    const { result } = renderHook(() => useSale(5));

    await waitFor(() => expect(result.current.sale).not.toBeNull());
    expect(mocked.getByIdWithTotals).toHaveBeenCalledWith(5);
    expect(result.current.sale?.totalPaid).toBe(500);
    expect(result.current.loading).toBe(false);
  });

  it('no llama al servicio cuando el id es null', async () => {
    const { result } = renderHook(() => useSale(null));

    await act(async () => {
      await Promise.resolve();
    });

    expect(mocked.getByIdWithTotals).not.toHaveBeenCalled();
    expect(result.current.sale).toBeNull();
  });
});
