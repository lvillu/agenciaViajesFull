/**
 * useProviders Hook
 * Hook personalizado para gestión de proveedores
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { providerService } from '@/services/providerService';
import { Provider, CreateProviderRequest, UpdateProviderRequest } from '@/types/provider';
import { DEFAULT_PAGE_SIZE, PageRequest, PagedResponse } from '@/types/api';

interface UseProvidersOptions extends PageRequest {
  includeInactive?: boolean;
  enabled?: boolean;
}

const emptyPage = (page: number, pageSize: number): PagedResponse<Provider> => ({
  items: [],
  page,
  pageSize,
  totalCount: 0,
});

export const useProviders = ({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  searchTerm = '',
  includeInactive = false,
  enabled = true,
}: UseProvidersOptions = {}) => {
  const [result, setResult] = useState<PagedResponse<Provider>>(() => emptyPage(page, pageSize));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await providerService.getAll({ page, pageSize, searchTerm, includeInactive }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar proveedores');
    } finally {
      setLoading(false);
    }
  }, [includeInactive, page, pageSize, searchTerm]);

  const getProviderById = useCallback(async (id: number): Promise<Provider | null> => {
    try {
      const provider = await providerService.getById(id);
      return provider;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar proveedor');
      return null;
    }
  }, []);

  const createProvider = useCallback(async (provider: CreateProviderRequest): Promise<Provider | null> => {
    setLoading(true);
    setError(null);
    try {
      const newProvider = await providerService.create(provider);
      if (enabled) await fetchProviders();
      return newProvider;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al crear proveedor');
      return null;
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchProviders]);

  const updateProvider = useCallback(async (id: number, provider: UpdateProviderRequest): Promise<Provider | null> => {
    setLoading(true);
    setError(null);
    try {
      const updatedProvider = await providerService.update(id, provider);
      if (enabled) await fetchProviders();
      return updatedProvider;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al actualizar proveedor');
      return null;
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchProviders]);

  const deleteProvider = useCallback(async (id: number): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await providerService.delete(id);
      if (enabled) await fetchProviders();
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar proveedor');
      return false;
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchProviders]);

  useEffect(() => {
    // Fetching synchronizes the hook with its query parameters.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (enabled) fetchProviders();
  }, [enabled, fetchProviders]);

  return {
    providers: result.items,
    totalCount: result.totalCount,
    page: result.page,
    pageSize: result.pageSize,
    loading,
    error,
    fetchProviders,
    getProviderById,
    createProvider,
    updateProvider,
    deleteProvider,
  };
};
