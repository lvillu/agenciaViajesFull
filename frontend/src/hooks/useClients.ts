/**
 * useClients Hook
 * Hook personalizado para gestión de clientes
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { clientService } from '@/services/clientService';
import { Client, CreateClientRequest, UpdateClientRequest } from '@/types/client';
import { DEFAULT_PAGE_SIZE, PageRequest, PagedResponse } from '@/types/api';

interface UseClientsOptions extends PageRequest {
  includeInactive?: boolean;
  enabled?: boolean;
}

const emptyPage = (page: number, pageSize: number): PagedResponse<Client> => ({
  items: [],
  page,
  pageSize,
  totalCount: 0,
});

export const useClients = ({
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  searchTerm = '',
  includeInactive = false,
  enabled = true,
}: UseClientsOptions = {}) => {
  const [result, setResult] = useState<PagedResponse<Client>>(() => emptyPage(page, pageSize));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await clientService.getAll({ page, pageSize, searchTerm, includeInactive }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar clientes');
    } finally {
      setLoading(false);
    }
  }, [includeInactive, page, pageSize, searchTerm]);

  const getClientById = useCallback(async (id: number): Promise<Client | null> => {
    try {
      const client = await clientService.getById(id);
      return client;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar cliente');
      return null;
    }
  }, []);

  const createClient = useCallback(async (client: CreateClientRequest): Promise<Client> => {
    setLoading(true);
    try {
      const newClient = await clientService.create(client);
      if (enabled) await fetchClients();
      return newClient;
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchClients]);

  const updateClient = useCallback(async (id: number, client: UpdateClientRequest): Promise<Client> => {
    setLoading(true);
    try {
      const updatedClient = await clientService.update(id, client);
      if (enabled) await fetchClients();
      return updatedClient;
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchClients]);

  const deleteClient = useCallback(async (id: number): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await clientService.delete(id);
      if (enabled) await fetchClients();
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar cliente');
      return false;
    } finally {
      setLoading(false);
    }
  }, [enabled, fetchClients]);

  useEffect(() => {
    // Fetching synchronizes the hook with its query parameters.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (enabled) fetchClients();
  }, [enabled, fetchClients]);

  return {
    clients: result.items,
    totalCount: result.totalCount,
    page: result.page,
    pageSize: result.pageSize,
    loading,
    error,
    fetchClients,
    getClientById,
    createClient,
    updateClient,
    deleteClient,
  };
};
