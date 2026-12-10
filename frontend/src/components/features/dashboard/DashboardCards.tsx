/**
 * DashboardCards Component
 * 3 tarjetas resumen: Ganancias liquidadas, Por liquidar, Cerca de cancelarse
 */

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Skeleton,
  Alert,
  Tooltip,
} from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import EventNoteIcon from '@mui/icons-material/EventNote';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CloseIcon from '@mui/icons-material/Close';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { DashboardCardsResponse, DashboardSaleItem } from '@/types/dashboard';
import { dashboardService } from '@/services/dashboardService';
import { DEFAULT_PAGE_SIZE, PagedResponse } from '@/types/api';
import { DataGrid } from '@/components/ui/DataGrid';

interface DashboardCardsProps {
  data: DashboardCardsResponse | null;
  loading: boolean;
  error: string | null;
}

const formatCurrency = (amount: number, isDollar = false) => {
  const locale = isDollar ? 'en-US' : 'es-MX';
  const currency = isDollar ? 'USD' : 'MXN';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// ─── Skeleton para una card ──────────────────────────────────────────────────
const CardSkeleton: React.FC = () => (
  <Card sx={{ borderRadius: '12px', border: '1px solid #D8DAEA', boxShadow: 'none', flex: 1, minWidth: 0 }}>
    <CardContent sx={{ p: 3 }}>
      <Skeleton variant="rectangular" width={40} height={40} sx={{ borderRadius: '10px', mb: 2 }} />
      <Skeleton variant="text" width="60%" height={18} />
      <Skeleton variant="text" width="40%" height={36} sx={{ mt: 0.5 }} />
      <Skeleton variant="text" width="50%" height={16} sx={{ mt: 1 }} />
    </CardContent>
  </Card>
);

// ─── Modal de detalle de reservas ───────────────────────────────────────────
interface SalesDetailModalProps {
  open: boolean;
  title: string;
  loadSales: (request: { page: number; pageSize: number; searchTerm?: string }) => Promise<PagedResponse<DashboardSaleItem>>;
  onClose: () => void;
}

const SalesDetailModal: React.FC<SalesDetailModalProps> = ({ open, title, loadSales, onClose }) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [searchTerm, setSearchTerm] = useState('');
  const [result, setResult] = useState<PagedResponse<DashboardSaleItem>>({
    items: [],
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    totalCount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearchChange = useCallback((value: string) => {
    setPage(1);
    setSearchTerm(value);
  }, []);

  useEffect(() => {
    if (!open) return;

    let active = true;
    // The effect coordinates visible loading/error state with the network request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError(null);
    loadSales({ page, pageSize, searchTerm: searchTerm || undefined })
      .then((response) => {
        if (active) setResult(response);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Error al cargar reservas');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadSales, open, page, pageSize, searchTerm]);

  return (
  <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
    <DialogTitle
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid #D8DAEA',
        pb: 2,
        fontWeight: 700,
        fontSize: '18px',
      }}
    >
      {title}
      <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary' }}>
        <CloseIcon fontSize="small" />
      </IconButton>
    </DialogTitle>
    <DialogContent sx={{ p: 0 }}>
      <DataGrid
        columns={[
          { id: 'client', label: 'Cliente', render: (sale) => sale.clientName || '—' },
          { id: 'provider', label: 'Proveedor', render: (sale) => sale.providerName || '—' },
          {
            id: 'reservationNumber',
            label: '# Reserva',
            render: (sale) => (
              <Chip
                label={sale.reservationNumber || 'Sin #'}
                size="small"
                sx={{ bgcolor: 'rgba(99,102,241,0.1)', color: '#6366f1', fontWeight: 600, fontSize: '11px' }}
              />
            ),
          },
          {
            id: 'totalAmount',
            label: 'Total',
            align: 'right',
            render: (sale) => formatCurrency(sale.totalAmount, sale.isDollar),
          },
          {
            id: 'remainingBalance',
            label: 'Saldo',
            align: 'right',
            render: (sale) => formatCurrency(sale.remainingBalance, sale.isDollar),
          },
          { id: 'finalPaymentDueDate', label: 'Fecha límite', render: (sale) => formatDate(sale.finalPaymentDueDate) },
          { id: 'travelDate', label: 'Viaje', render: (sale) => formatDate(sale.travelDate) },
        ]}
        rows={result.items}
        getRowId={(sale) => sale.id}
        page={page}
        pageSize={pageSize}
        totalCount={result.totalCount}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        loading={loading}
        error={error}
        emptyMessage="No hay reservas para mostrar."
        searchTerm={searchTerm}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Buscar por cliente, proveedor o reserva..."
      />
    </DialogContent>
  </Dialog>
  );
};

// ─── Card individual ─────────────────────────────────────────────────────────
interface StatCardProps {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  subLabel?: string;
  accentColor: string;
  clickable?: boolean;
  onClick?: () => void;
}

const StatCard: React.FC<StatCardProps> = ({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  subLabel,
  accentColor,
  clickable,
  onClick,
}) => (
  <Card
    onClick={clickable ? onClick : undefined}
    sx={{
      borderRadius: '12px',
      border: '1px solid #D8DAEA',
      boxShadow: 'none',
      flex: 1,
      minWidth: 0,
      cursor: clickable ? 'pointer' : 'default',
      transition: 'box-shadow 0.2s, transform 0.15s',
      '&:hover': clickable
        ? { boxShadow: '0 4px 20px rgba(0,0,0,0.10)', transform: 'translateY(-2px)' }
        : {},
      position: 'relative',
      overflow: 'hidden',
      '&::after': {
        content: '""',
        position: 'absolute',
        top: 0,
        left: 0,
        width: '4px',
        height: '100%',
        bgcolor: accentColor,
        borderRadius: '0 2px 2px 0',
      },
    }}
  >
    <CardContent sx={{ p: 3, pl: 3.5 }}>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: '10px',
          bgcolor: iconBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          mb: 2,
          color: iconColor,
        }}
      >
        {icon}
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500, mb: 0.5 }}>
        {label}
      </Typography>
      <Typography variant="h3" sx={{ fontWeight: 800, color: 'text.primary', lineHeight: 1.1 }}>
        {value}
      </Typography>
      {subLabel && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '12px' }}>
            {subLabel}
          </Typography>
          {clickable && (
            <Tooltip title="Ver detalle">
              <InfoOutlinedIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
            </Tooltip>
          )}
        </Box>
      )}
    </CardContent>
  </Card>
);

// ─── Componente principal ────────────────────────────────────────────────────
export const DashboardCards: React.FC<DashboardCardsProps> = ({ data, loading, error }) => {
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [cancellationModalOpen, setCancellationModalOpen] = useState(false);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error" sx={{ borderRadius: '10px' }}>{error}</Alert>;
  }

  if (!data) return null;

  const currentMonthName = new Date().toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });

  return (
    <>
      <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
        {/* Card 1 — Ganancias liquidadas */}
        <StatCard
          icon={<TrendingUpIcon />}
          iconBg="rgba(91,169,179,0.12)"
          iconColor="#5BA9B3"
          accentColor="#5BA9B3"
          label="Ganancias liquidadas"
          value={formatCurrency(data.estimatedProfitCurrentMonth)}
          subLabel={`Mes en curso · ${currentMonthName}`}
        />

        {/* Card 2 — Reservas por liquidar */}
        <StatCard
          icon={<EventNoteIcon />}
          iconBg="rgba(173,97,213,0.12)"
          iconColor="#AD61D5"
          accentColor="#AD61D5"
          label="Reservas por liquidar"
          value={String(data.pendingSettlementCount)}
          subLabel={`Mes en curso · Ver detalle`}
          clickable
          onClick={() => setPendingModalOpen(true)}
        />

        {/* Card 3 — Cerca de cancelarse */}
        <StatCard
          icon={<WarningAmberIcon />}
          iconBg="rgba(234,179,8,0.12)"
          iconColor="#ca8a04"
          accentColor="#ca8a04"
          label="Próximas a cancelarse"
          value={String(data.nearCancellationCount)}
          subLabel="Menos de 5 días · Ver detalle"
          clickable
          onClick={() => setCancellationModalOpen(true)}
        />
      </Box>

      {/* Modals */}
      <SalesDetailModal
        open={pendingModalOpen}
        title="Reservas por liquidar — Mes en curso"
        loadSales={dashboardService.getPendingSettlementSales}
        onClose={() => setPendingModalOpen(false)}
      />
      <SalesDetailModal
        open={cancellationModalOpen}
        title="Reservas próximas a cancelarse (< 5 días)"
        loadSales={dashboardService.getNearCancellationSales}
        onClose={() => setCancellationModalOpen(false)}
      />
    </>
  );
};
