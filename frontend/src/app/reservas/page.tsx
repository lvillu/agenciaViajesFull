/**
 * Reservas Page
 * Gestión completa de reservas/ventas (CRUD)
 */

'use client';

import React, { useCallback, useMemo, useState } from 'react';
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
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PaymentIcon from '@mui/icons-material/Payment';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/shared/Header';
import { Footer } from '@/components/shared/Footer';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { ViewPaymentsModal } from '@/components/shared/ViewPaymentsModal';
import { AddPaymentModal } from '@/components/shared/AddPaymentModal';
import { useSales } from '@/hooks/useSales';
import { usePayments } from '@/hooks/usePayments';
import { Sale, SaleWithTotals } from '@/types/sale';
import { saleService } from '@/services/saleService';
import { formatCurrency } from '@/lib/formatCurrency';
import { DataGrid } from '@/components/ui/DataGrid';

export default function ReservasPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(25);
  const [paymentsSearchTerm, setPaymentsSearchTerm] = useState('');
  const handleSearchChange = useCallback((value: string) => {
    setPage(1);
    setSearchTerm(value);
  }, []);

  const { sales, totalCount, loading, error, deleteSale, fetchSales } = useSales({
    page,
    pageSize,
    searchTerm,
  });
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
    if (sale.balance === 0) {
      return (
        <Chip
          label="Liquidado"
          size="small"
          sx={{ bgcolor: '#dcfce7', color: '#16a34a', fontWeight: 700, fontSize: '11px', border: 'none' }}
        />
      );
    }
    if (sale.isOverdue) {
      return (
        <Chip
          label="Vencido"
          size="small"
          sx={{ bgcolor: '#fee2e2', color: '#991b1b', fontWeight: 700, fontSize: '11px', border: 'none' }}
        />
      );
    }
    if (sale.totalPaid > 0) {
      return (
        <Chip
          label="Pago Parcial"
          size="small"
          sx={{ bgcolor: '#fef9c3', color: '#854d0e', fontWeight: 700, fontSize: '11px', border: 'none' }}
        />
      );
    }
    return (
      <Chip
        label="Pendiente"
        size="small"
        sx={{ bgcolor: 'rgba(189, 191, 220, 0.25)', color: '#8B8DA8', fontWeight: 700, fontSize: '11px', border: 'none' }}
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
                { id: 'client', label: 'Cliente', render: (sale) => <Typography variant="body1" sx={{ fontWeight: 500 }}>{sale.clientName || '-'}</Typography> },
                {
                  id: 'provider',
                  label: 'Proveedor',
                  render: (sale) => {
                    const providers = sale.providers?.length
                      ? sale.providers
                      : sale.providerName
                        ? [{ providerName: sale.providerName }]
                        : [];
                    const fullText = providers.map((provider) => provider.providerName || '').filter(Boolean).join(', ');
                    const truncated = fullText.length > 15 ? `${fullText.slice(0, 15)}...` : fullText;
                    if (!fullText) return <Typography variant="body2" color="text.secondary">-</Typography>;
                    return (
                      <Tooltip title={fullText.length > 15 ? fullText : ''} arrow>
                        <Typography variant="body2" color="text.secondary" sx={{ cursor: fullText.length > 15 ? 'default' : 'inherit' }}>
                          {truncated}
                        </Typography>
                      </Tooltip>
                    );
                  },
                },
                { id: 'reservationNumber', label: 'Clave de Reserva', render: (sale) => <Typography variant="body2" color="text.secondary" noWrap sx={{ maxWidth: 200 }}>{sale.reservationNumber || '-'}</Typography> },
                { id: 'travelDate', label: 'Fecha Viaje', render: (sale) => <Typography variant="body2" color="text.secondary">{formatDate(sale.travelDate)}</Typography> },
                { id: 'totalAmount', label: 'Total', align: 'right', render: (sale) => <Typography sx={{ fontWeight: 'medium' }}>{formatCurrency(sale.totalAmount, sale.isDollar)}</Typography> },
                { id: 'totalPaid', label: 'Pagado', align: 'right', render: (sale) => <Typography color="success.main">{formatCurrency(sale.totalPaid, sale.isDollar)}</Typography> },
                { id: 'balance', label: 'Saldo', align: 'right', render: (sale) => <Typography color={sale.balance > 0 ? 'error.main' : 'success.main'} sx={{ fontWeight: 'medium' }}>{formatCurrency(sale.balance, sale.isDollar)}</Typography> },
                {
                  id: 'profit',
                  label: 'Ganancia',
                  align: 'right',
                  render: (sale) => sale.profitAmount != null && sale.profitAmount > 0
                    ? <Typography sx={{ color: '#16a34a', fontWeight: 700 }}>{formatCurrency(sale.profitAmount, sale.isDollar)}</Typography>
                    : sale.profitPercentage != null
                      ? <Typography sx={{ fontSize: '0.75rem', color: '#64748b' }}>{sale.profitPercentage}%</Typography>
                      : <Typography sx={{ color: '#cbd5e1' }}>—</Typography>,
                },
                { id: 'status', label: 'Estado', render: getStatusChip },
                {
                  id: 'actions',
                  label: 'Acciones',
                  align: 'center',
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
              emptyMessage={searchTerm ? 'No se encontraron reservas que coincidan con la búsqueda' : 'No hay reservas registradas'}
              loadingMessage="Cargando reservas..."
              minWidth={1100}
              searchTerm={searchTerm}
              onSearchChange={handleSearchChange}
              searchPlaceholder="Buscar por cliente, proveedor, clave de reserva o descripción..."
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
