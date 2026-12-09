/**
 * usePayments Hook
 * Manejo de estado y operaciones para pagos de ventas
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { paymentService } from '@/services/paymentService';
import { Payment } from '@/types/payment';
import { DEFAULT_PAGE_SIZE, PagedResponse } from '@/types/api';

const emptyPage = (page: number, pageSize: number): PagedResponse<Payment> => ({
  items: [],
  page,
  pageSize,
  totalCount: 0,
});

export const usePayments = (
  saleId: number | null,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  searchTerm = '',
) => {
  const [result, setResult] = useState<PagedResponse<Payment>>(() => emptyPage(page, pageSize));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    if (!saleId) {
      setResult(emptyPage(page, pageSize));
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setResult(await paymentService.getBySale(saleId, { page, pageSize, searchTerm }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al cargar pagos');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, saleId, searchTerm]);

  const deletePayment = async (id: number): Promise<boolean> => {
    try {
      await paymentService.delete(id);
      await fetchPayments();
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al eliminar pago');
      return false;
    }
  };

  useEffect(() => {
    // Carga inicial al montar con la funcion de refresh compartida (convencion del
    // proyecto); el setLoading sincrono es intencional y no se ejecuta durante el render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchPayments();
  }, [fetchPayments]);

  return {
    payments: result.items,
    totalCount: result.totalCount,
    page: result.page,
    pageSize: result.pageSize,
    loading,
    error,
    fetchPayments,
    deletePayment,
  };
};
