import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReservasPage from './page';

const mocks = vi.hoisted(() => ({
  useSales: vi.fn(),
  getProviders: vi.fn(),
  getProvider: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/shared/Header', () => ({ Header: () => null }));
vi.mock('@/components/shared/Footer', () => ({ Footer: () => null }));
vi.mock('@/components/shared/Breadcrumbs', () => ({ Breadcrumbs: () => null }));
vi.mock('@/components/shared/ViewPaymentsModal', () => ({ ViewPaymentsModal: () => null }));
vi.mock('@/components/shared/AddPaymentModal', () => ({ AddPaymentModal: () => null }));
vi.mock('@/hooks/useSales', () => ({ useSales: mocks.useSales }));
vi.mock('@/hooks/usePayments', () => ({
  usePayments: () => ({ payments: [], totalCount: 0, loading: false, error: null, fetchPayments: vi.fn() }),
}));
vi.mock('@/services/providerService', () => ({
  providerService: { getAll: mocks.getProviders, getById: mocks.getProvider },
}));

const sale = {
  id: 1, clientId: 1, clientName: 'Cliente', travelDate: '2026-10-01',
  totalAmount: 100, totalPaid: 0, remainingBalance: 100, isDollar: false,
  active: true, displayStatus: 'Cancelada',
};

describe('listado de reservas', () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useSales.mockReturnValue({
      sales: [sale, { ...sale, id: 2, displayStatus: undefined }],
      totalCount: 30, loading: false, error: null, deleteSale: vi.fn(), fetchSales: vi.fn(),
    });
    mocks.getProviders.mockResolvedValue({
      items: [{ id: 4, name: 'Proveedor inactivo', acronym: 'PI', active: false }],
      page: 1, pageSize: 25, totalCount: 1,
    });
  });

  it('muestra el estado del servidor sin deducirlo y conserva acciones y paginación', () => {
    render(<ReservasPage />);
    expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, pageSize: 10 }));
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.queryByText('Pendiente')).not.toBeInTheDocument();
    expect(screen.getAllByTitle('Ver Pagos')).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: 'Acciones' })).toHaveStyle({ position: 'sticky' });
  });

  it('valida fechas, filtra proveedor y estado, reinicia página y limpia también la búsqueda pendiente', async () => {
    render(<ReservasPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    fireEvent.click(screen.getByRole('button', { name: /Mostrar filtros/ }));
    expect(screen.getByRole('button', { name: /Ocultar filtros/ })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.change(screen.getByLabelText('Fecha de viaje desde'), { target: { value: '2026-10-10' } });
    await waitFor(() => expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, travelDateFrom: '2026-10-10',
    })));
    fireEvent.change(screen.getByLabelText('Fecha de viaje hasta'), { target: { value: '2026-10-01' } });
    expect(await screen.findByText('La fecha hasta no puede ser anterior a la fecha desde')).toBeInTheDocument();
    expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({ travelDateTo: undefined }));
    fireEvent.change(screen.getByLabelText('Fecha de viaje hasta'), { target: { value: '2026-10-20' } });
    await waitFor(() => expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({ travelDateTo: '2026-10-20' })));

    expect(mocks.getProviders).toHaveBeenCalledWith(expect.objectContaining({ includeInactive: true, page: 1 }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Proveedor (todos)' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Proveedor inactivo' }));
    await waitFor(() => expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({ providerId: 4 })));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Estado' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Por Cancelar' }));
    expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'Por Cancelar' }));
    fireEvent.change(screen.getByLabelText('Buscar reservas'), { target: { value: 'viaje' } });
    expect(screen.getByRole('button', { name: /Ocultar filtros \(5\)/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(screen.getByLabelText('Buscar reservas')).toHaveValue('');
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, searchTerm: '', travelDateFrom: undefined, travelDateTo: undefined,
      providerId: undefined, status: undefined,
    }));
  }, 15000);

  it('muestra errores al cargar proveedores', async () => {
    mocks.getProviders.mockRejectedValue(new Error('Error de proveedores'));
    render(<ReservasPage />);
    fireEvent.click(screen.getByRole('button', { name: /Mostrar filtros/ }));
    expect(await screen.findByText('Error de proveedores')).toBeInTheDocument();
  });

  it('aplica la búsqueda con debounce y conserva filtros al plegar el panel', async () => {
    render(<ReservasPage />);
    fireEvent.click(screen.getByRole('button', { name: /Mostrar filtros/ }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Estado' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Pago Parcial' }));
    fireEvent.click(screen.getByRole('button', { name: /Ocultar filtros/ }));
    fireEvent.change(screen.getByLabelText('Buscar reservas'), { target: { value: 'playa' } });
    await waitFor(() => expect(mocks.useSales).toHaveBeenLastCalledWith(expect.objectContaining({
      page: 1, status: 'Pago Parcial', searchTerm: 'playa',
    })));
    fireEvent.click(screen.getByRole('button', { name: /Mostrar filtros/ }));
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveTextContent('Pago Parcial');
  });
});
