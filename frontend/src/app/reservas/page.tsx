/**
 * Reservas Page
 * Gestión completa de reservas/ventas (CRUD)
 */

'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Container,
  Box,
  Typography,
  Card,
  CardContent,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Chip,
  Tooltip,
  TextField,
  MenuItem,
  Collapse,
  InputAdornment,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PaymentIcon from '@mui/icons-material/Payment';
import VisibilityIcon from '@mui/icons-material/Visibility';
import SearchIcon from '@mui/icons-material/Search';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/shared/Header';
import { Footer } from '@/components/shared/Footer';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { ViewPaymentsModal } from '@/components/shared/ViewPaymentsModal';
import { AddPaymentModal } from '@/components/shared/AddPaymentModal';
import { useSales } from '@/hooks/useSales';
import { usePayments } from '@/hooks/usePayments';
import { Sale, SaleDisplayStatus, SaleWithTotals } from '@/types/sale';
import { saleService } from '@/services/saleService';
import { formatCurrency } from '@/lib/formatCurrency';
import { DataGrid } from '@/components/ui/DataGrid';
import { PagedAutocomplete } from '@/components/shared/PagedAutocomplete';
import { providerService } from '@/services/providerService';
import { PageRequest } from '@/types/api';
import { Provider } from '@/types/provider';

const dateFiltersSchema = z.object({
  travelDateFrom: z.union([z.literal(''), z.iso.date()]),
  travelDateTo: z.union([z.literal(''), z.iso.date()]),
}).refine(
  ({ travelDateFrom, travelDateTo }) => !travelDateFrom || !travelDateTo || travelDateFrom <= travelDateTo,
  { path: ['travelDateTo'], message: 'La fecha hasta no puede ser anterior a la fecha desde' },
);
type DateFilters = z.infer<typeof dateFiltersSchema>;
const emptyDates: DateFilters = { travelDateFrom: '', travelDateTo: '' };
const statuses = ['Pendiente', 'Pago Parcial', 'Liquidado', 'Cancelada', 'Por Cancelar'] as const satisfies readonly SaleDisplayStatus[];
const fetchProviders = (request: PageRequest) => providerService.getAll({ ...request, includeInactive: true });
const getProviderLabel = (provider: Provider) => provider.name;

export default function ReservasPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [providerId, setProviderId] = useState<number | undefined>();
  const [status, setStatus] = useState<(typeof statuses)[number] | ''>('');
  const [appliedDates, setAppliedDates] = useState<DateFilters>(emptyDates);
  const { control, reset, trigger, formState: { errors } } = useForm<DateFilters>({
    resolver: zodResolver(dateFiltersSchema),
    defaultValues: emptyDates,
    mode: 'onChange',
  });
  const dateFrom = useWatch({ control, name: 'travelDateFrom' });
  const dateTo = useWatch({ control, name: 'travelDateTo' });
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(25);
  const [paymentsSearchTerm, setPaymentsSearchTerm] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(searchInput), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const result = dateFiltersSchema.safeParse({ travelDateFrom: dateFrom, travelDateTo: dateTo });
    if (result.success) {
      // Solo enviar rangos validados; conservar el último válido mientras se corrige.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAppliedDates(result.data);
    }
  }, [dateFrom, dateTo]);

  const clearFilters = useCallback(() => {
    setPage(1);
    setSearchInput('');
    setSearchTerm('');
    setProviderId(undefined);
    setStatus('');
    setAppliedDates(emptyDates);
    reset(emptyDates);
  }, [reset]);
  const activeFilters = Number(!!searchInput.trim()) + Number(!!dateFrom) + Number(!!dateTo)
    + Number(providerId !== undefined) + Number(!!status);

  const salesOptions = {
    page,
    pageSize,
    searchTerm,
    travelDateFrom: appliedDates.travelDateFrom || undefined,
    travelDateTo: appliedDates.travelDateTo || undefined,
    providerId,
    status: status || undefined,
  };
  const { sales, totalCount, loading, error, deleteSale, fetchSales } = useSales(salesOptions);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saleToDelete, setSaleToDelete] = useState<Sale | null>(null);

  // Modales de pagos
  const [viewPaymentsModalOpen, setViewPaymentsModalOpen] = useState(false);
  const [addPaymentModalOpen, setAddPaymentModalOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<SaleWithTotals | null>(null);

  const {
    payments,
    totalCount: paymentsTotalCount,
    loading: loadingPayments,
    error: errorPayments,
    fetchPayments,
  } = usePayments(selectedSale?.id || null, paymentsPage, paymentsPageSize, paymentsSearchTerm);

  // Calcular totales para todas las ventas
  const salesWithTotals = useMemo(() => {
    return sales.map((sale) => saleService.calculateTotals(sale));
  }, [sales]);

  // Navegar a crear (forzar URL limpia sin query params)
  const handleCreate = () => {
    // Usar replace + href para evitar que Next.js preserve query params previos
    window.location.href = '/reservas/nueva';
  };

  // Navegar a editar
  const handleEdit = (sale: Sale) => {
    router.push(`/reservas/nueva?id=${sale.id}`);
  };

  // Abrir diálogo de eliminar
  const handleOpenDelete = (sale: Sale) => {
    setSaleToDelete(sale);
    setDeleteDialogOpen(true);
  };

  // Confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!saleToDelete) return;

    const success = await deleteSale(saleToDelete.id);
    if (success) {
      setDeleteDialogOpen(false);
      setSaleToDelete(null);
    }
  };

  // Abrir modal de ver pagos
  const handleViewPayments = async (sale: SaleWithTotals) => {
    setPaymentsPage(1);
    setPaymentsSearchTerm('');
    setSelectedSale(sale);
    setViewPaymentsModalOpen(true);
  };

  // Abrir modal de agregar pago
  const handleAddPayment = async (sale: SaleWithTotals) => {
    setSelectedSale(sale);
    setAddPaymentModalOpen(true);
  };

  // Cerrar modales y recargar
  const handleClosePaymentsModal = () => {
    setViewPaymentsModalOpen(false);
    setSelectedSale(null);
  };

  const handleCloseAddPaymentModal = () => {
    setAddPaymentModalOpen(false);
    setSelectedSale(null);
  };

  const handlePaymentAdded = () => {
    setPaymentsPage(1);
    fetchPayments();
    fetchSales();
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-';
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateString)
      ? `${dateString}T12:00:00`
      : dateString;
    const date = new Date(normalized);
    if (isNaN(date.getTime())) return dateString;
    const day = date.getDate();
    const month = date.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '');
    const year = date.getFullYear();
    // Capitalizar primera letra del mes y quitar punto (ej: "nov" → "Nov")
    const monthCapitalized = month.charAt(0).toUpperCase() + month.slice(1);
    return `${day} ${monthCapitalized} ${year}`;
  };

  const getStatusChip = (sale: SaleWithTotals) => {
    if (!sale.displayStatus) return <Typography color="text.secondary">—</Typography>;
    return (
      <Chip
        label={sale.displayStatus}
        size="small"
        sx={{
          ...({
            Pendiente: { bgcolor: 'rgba(189, 191, 220, 0.25)', color: '#8B8DA8' },
            'Pago Parcial': { bgcolor: '#fef9c3', color: '#854d0e' },
            Liquidado: { bgcolor: '#dcfce7', color: '#16a34a' },
            Cancelada: { bgcolor: '#fee2e2', color: '#991b1b' },
            'Por Cancelar': { bgcolor: '#fef9c3', color: '#854d0e' },
          })[sale.displayStatus],
          fontWeight: 700,
          fontSize: '11px',
          border: 'none',
        }}
      />
    );
  };

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <Container maxWidth="xl" sx={{ py: 4, flex: 1, px: { xs: 2, sm: 3, lg: 4 } }}>
        <Breadcrumbs items={[{ label: 'Reservas' }]} />
        
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h1" sx={{ color: 'text.primary', fontWeight: 800 }}>
            Reservas
          </Typography>
          <Button 
            onClick={handleCreate} 
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            sx={{ px: 3 }}
          >
            Nueva Reserva
          </Button>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, alignItems: { sm: 'center' }, mb: 2 }}>
          <TextField
            fullWidth
            size="small"
            label="Buscar reservas"
            placeholder="Buscar por cliente, proveedor, clave de reserva o descripción..."
            value={searchInput}
            onChange={(event) => {
              setPage(1);
              setSearchInput(event.target.value);
            }}
            slotProps={{ inputLabel: { shrink: true }, input: { startAdornment: <InputAdornment position="start"><SearchIcon color="disabled" /></InputAdornment> } }}
          />
          <Button
            variant="contained"
            color="primary"
            aria-expanded={filtersOpen}
            aria-controls="filtros-reservas"
            onClick={() => setFiltersOpen((open) => !open)}
            sx={{ whiteSpace: 'nowrap' }}
          >
            {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'} ({activeFilters})
          </Button>
          <Button variant="text" color="primary" onClick={clearFilters} sx={{ whiteSpace: 'nowrap' }}>
            Limpiar filtros
          </Button>
        </Box>
        <Collapse in={filtersOpen}>
          <Box
            id="filtros-reservas"
            component="section"
            aria-label="Filtros de reservas"
            sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2, p: 2, mb: 2, bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
          >
            {(['travelDateFrom', 'travelDateTo'] as const).map((name) => (
              <Controller
                key={name}
                name={name}
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    type="date"
                    label={name === 'travelDateFrom' ? 'Fecha de viaje desde' : 'Fecha de viaje hasta'}
                    slotProps={{ inputLabel: { shrink: true } }}
                    error={!!errors[name]}
                    helperText={errors[name]?.message}
                    onChange={(event) => {
                      field.onChange(event);
                      setPage(1);
                      void trigger(['travelDateFrom', 'travelDateTo']);
                    }}
                  />
                )}
              />
            ))}
            <PagedAutocomplete
              label="Proveedor (todos)"
              valueId={providerId ?? 0}
              fetchPage={fetchProviders}
              fetchById={providerService.getById}
              getOptionLabel={getProviderLabel}
              onChange={(provider) => {
                setPage(1);
                setProviderId(provider?.id);
              }}
            />
            <TextField
              select
              label="Estado"
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value as (typeof statuses)[number] | '');
              }}
              slotProps={{ inputLabel: { shrink: true } }}
            >
              <MenuItem value="">Todos</MenuItem>
              {statuses.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
            </TextField>
          </Box>
        </Collapse>

        {/* Tabla */}
        <Card
          sx={{
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: 'none',
            my: 2,
          }}
        >
          <CardContent sx={{ p: 0 }}>
            <DataGrid<SaleWithTotals>
              columns={[
                { id: 'client', label: 'Cliente', minWidth: 240, render: (sale) => <Typography variant="body1" sx={{ fontWeight: 500 }}>{sale.clientName || '-'}</Typography> },
                {
                  id: 'provider',
                  label: 'Proveedor',
                  minWidth: 190,
                  render: (sale) => {
                    const providers = sale.providers?.length
                      ? sale.providers
                      : sale.providerName
                        ? [{ providerName: sale.providerName }]
                        : [];
                    const fullText = providers.map((provider) => provider.providerName || '').filter(Boolean).join(', ');
                    if (!fullText) return <Typography variant="body2" color="text.secondary">-</Typography>;
                    return <Tooltip title={fullText} arrow><Typography variant="body2" color="text.secondary" noWrap>{fullText}</Typography></Tooltip>;
                  },
                },
                { id: 'reservationNumber', label: 'Clave de Reserva', minWidth: 260, render: (sale) => <Typography variant="body2" color="text.secondary" noWrap>{sale.reservationNumber || '-'}</Typography> },
                { id: 'travelDate', label: 'Fecha Viaje', minWidth: 170, render: (sale) => <Typography variant="body2" color="text.secondary">{formatDate(sale.travelDate)}</Typography> },
                { id: 'totalAmount', label: 'Total', align: 'right', minWidth: 160, render: (sale) => <Typography sx={{ fontWeight: 'medium' }}>{formatCurrency(sale.totalAmount, sale.isDollar)}</Typography> },
                { id: 'totalPaid', label: 'Pagado', align: 'right', minWidth: 160, render: (sale) => <Typography color="success.main">{formatCurrency(sale.totalPaid, sale.isDollar)}</Typography> },
                { id: 'balance', label: 'Saldo', align: 'right', minWidth: 160, render: (sale) => <Typography color={sale.balance > 0 ? 'error.main' : 'success.main'} sx={{ fontWeight: 'medium' }}>{formatCurrency(sale.balance, sale.isDollar)}</Typography> },
                {
                  id: 'profit',
                  label: 'Ganancia',
                  align: 'right',
                  minWidth: 160,
                  render: (sale) => sale.profitAmount != null && sale.profitAmount > 0
                    ? <Typography sx={{ color: '#16a34a', fontWeight: 700 }}>{formatCurrency(sale.profitAmount, sale.isDollar)}</Typography>
                    : sale.profitPercentage != null
                      ? <Typography sx={{ fontSize: '0.75rem', color: '#64748b' }}>{sale.profitPercentage}%</Typography>
                      : <Typography sx={{ color: '#cbd5e1' }}>—</Typography>,
                },
                { id: 'status', label: 'Estado', minWidth: 140, render: getStatusChip },
                {
                  id: 'actions',
                  label: 'Acciones',
                  align: 'center',
                  stickyRight: true,
                  minWidth: 190,
                  render: (sale) => (
                    <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleViewPayments(sale)} title="Ver Pagos">
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleAddPayment(sale)} title="Agregar Pago">
                        <PaymentIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleEdit(sale)} title="Editar">
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleOpenDelete(sale)} title="Eliminar">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ),
                },
              ]}
              rows={salesWithTotals}
              getRowId={(sale) => sale.id}
              page={page}
              pageSize={pageSize}
              totalCount={totalCount}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              loading={loading}
              error={error}
              emptyMessage={activeFilters ? 'No se encontraron reservas que coincidan con los filtros' : 'No hay reservas registradas'}
              loadingMessage="Cargando reservas..."
              minWidth={1830}
            />
          </CardContent>
        </Card>

        {/* Modal de confirmación de eliminación */}
        <Dialog 
          open={deleteDialogOpen} 
          onClose={() => setDeleteDialogOpen(false)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>Confirmar Eliminación</DialogTitle>
          <DialogContent>
            <DialogContentText>
              ¿Estás seguro de que deseas eliminar la reserva{' '}
              <strong>{saleToDelete?.reservationNumber || saleToDelete?.description}</strong>?
              Esta acción no se puede deshacer.
            </DialogContentText>
          </DialogContent>
          <DialogActions sx={{ p: 2, gap: 1 }}>
            <Button 
              onClick={() => setDeleteDialogOpen(false)} 
              variant="outlined"
              color="inherit"
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleConfirmDelete} 
              variant="contained" 
              color="error"
            >
              Eliminar
            </Button>
          </DialogActions>
        </Dialog>

        {/* Modal de ver pagos */}
        {selectedSale && (
          <ViewPaymentsModal
            open={viewPaymentsModalOpen}
            onClose={handleClosePaymentsModal}
            payments={payments}
            loading={loadingPayments}
            error={errorPayments}
            totalCount={paymentsTotalCount}
            page={paymentsPage}
            pageSize={paymentsPageSize}
            onPageChange={setPaymentsPage}
            onPageSizeChange={(size) => {
              setPaymentsPageSize(size);
              setPaymentsPage(1);
            }}
            searchTerm={paymentsSearchTerm}
            onSearchChange={(value) => {
              setPaymentsSearchTerm(value);
              setPaymentsPage(1);
            }}
            isDollar={selectedSale.isDollar}
            totalAmount={selectedSale.totalAmount}
            sale={selectedSale}
          />
        )}

        {/* Modal de agregar pago */}
        {selectedSale && (
          <AddPaymentModal
            open={addPaymentModalOpen}
            onClose={handleCloseAddPaymentModal}
            saleId={selectedSale.id}
            totalAmount={selectedSale.totalAmount}
            totalPaid={selectedSale.totalPaid}
            isDollar={selectedSale.isDollar}
            onPaymentAdded={handlePaymentAdded}
          />
        )}
      </Container>
      <Footer />
    </Box>
  );
}
