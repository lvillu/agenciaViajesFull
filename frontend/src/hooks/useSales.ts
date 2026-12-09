/**
 * useSales Hook
 * Manejo de estado y operaciones CRUD para ventas
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { saleService } from '@/services/saleService';
import { Sale, SaleListFilters, SaleWithTotals } from '@/types/sale';
import { DEFAULT_PAGE_SIZE, PageRequest, PagedResponse } from '@/types/api';

interface UseSalesOptions extends PageRequest, SaleListFilters {
  includeInactive?: boolean;
}

const emptyPage = (page: number, pageSize: number): PagedResponse<Sale> => ({
  items: [],
  page,
  pageSize,
  totalCount: 0,
});

export const useSales = ({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  searchTerm = '',
  includeInactive = false,
  travelDateFrom,
  travelDateTo,
  providerId,
  status,
}: UseSalesOptions = {}) => {
  const key = JSON.stringify([page, pageSize, searchTerm, includeInactive, travelDateFrom, travelDateTo, providerId, status]);
  const [state, setState] = useState<{
    key: string;
    result: PagedResponse<Sale>;
    loading: boolean;
    error: string | null;
  }>(() => ({ key, result: emptyPage(page, pageSize), loading: true, error: null }));
  const requestId = useRef(0);
  const activeKey = useRef<string | null>(null);
  const latestFetch = useRef<(() => Promise<void>) | null>(null);

  const fetchSales = useCallback(async () => {
    if (activeKey.current !== key) return;
    const currentRequest = ++requestId.current;
    setState((previous) => ({
      key,
      result: previous.key === key ? previous.result : emptyPage(page, pageSize),
      loading: true,
      error: null,
    }));
    try {
      const result = await saleService.getAll({
        page, pageSize, searchTerm, includeInactive,
        ...(travelDateFrom !== undefined && { travelDateFrom }),
        ...(travelDateTo !== undefined && { travelDateTo }),
        ...(providerId !== undefined && { providerId }),
        ...(status !== undefined && { status }),
      });
      if (requestId.current === currentRequest) {
        setState({ key, result, loading: false, error: null });
      }
    } catch (err: unknown) {
      if (requestId.current === currentRequest) {
        setState((previous) => ({
          ...previous,
          loading: false,
          error: err instanceof Error ? err.message : 'Error al cargar ventas',
        }));
      }
    }
  }, [includeInactive, key, page, pageSize, searchTerm, travelDateFrom, travelDateTo, providerId, status]);

  const deleteSale = async (id: number): Promise<boolean> => {
    try {
      await saleService.delete(id);
      await latestFetch.current?.();
      return true;
    } catch (err: unknown) {
      setState((previous) => ({
        ...previous,
        error: err instanceof Error ? err.message : 'Error al eliminar venta',
      }));
      return false;
    }
  };

  useEffect(() => {
    const requestCounter = requestId;
    activeKey.current = key;
    latestFetch.current = fetchSales;
    // Convencion del proyecto: carga inicial con funcion de refresh compartida.
    fetchSales();
    return () => {
      activeKey.current = null;
      latestFetch.current = null;
      requestCounter.current++;
    };
  }, [fetchSales, key]);

  // No mostrar datos ni errores de una consulta anterior durante el cambio de filtros.
  const current = state.key === key
    ? state
    : { result: emptyPage(page, pageSize), loading: true, error: null };

  return {
    sales: current.result.items,
    totalCount: current.result.totalCount,
    page: current.result.page,
    pageSize: current.result.pageSize,
    loading: current.loading,
    error: current.error,
    fetchSales,
    deleteSale,
  };
};

/**
 * useSale Hook
 * Hook para obtener una venta específica con totales
 */
export const useSale = (id: number | null) => {
  const [sale, setSale] = useState<SaleWithTotals | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSale = useCallback(async () => {
    if (!id) {
      setSale(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await saleService.getByIdWithTotals(id);
      setSale(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar venta');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // Carga de la venta al montar; refetch expuesto para recarga manual.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSale();
  }, [fetchSale]);

  return {
    sale,
    loading,
    error,
    refetch: fetchSale,
  };
};
