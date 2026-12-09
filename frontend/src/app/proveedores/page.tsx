/**
 * Proveedores Page
 * Gestión completa de proveedores (CRUD)
 */

'use client';

import React, { useCallback, useState } from 'react';
import {
  Container,
  Box,
  Typography,
  Card,
  CardContent,
  IconButton,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Chip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { Header } from '@/components/shared/Header';
import { Footer } from '@/components/shared/Footer';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { ProviderFormModal } from '@/components/shared/ProviderFormModal';
import { useProviders } from '@/hooks/useProviders';
import { useAlert } from '@/hooks/useAlert';
import { Provider } from '@/types/provider';
import { ProviderFormData } from '@/lib/validationSchemas';
import { DataGrid, DataGridSearch } from '@/components/ui/DataGrid';

export default function ProveedoresPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const handleSearchChange = useCallback((value: string) => {
    setPage(1);
    setSearchTerm(value);
  }, []);

  const {
    providers,
    totalCount,
    loading,
    error,
    createProvider,
    updateProvider,
    deleteProvider,
  } = useProviders({ page, pageSize, searchTerm });

  const { showSuccess, showError } = useAlert();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [providerToDelete, setProviderToDelete] = useState<Provider | null>(null);
  // Abrir modal para crear
  const handleOpenCreate = () => {
    setSelectedProvider(null);
    setModalOpen(true);
  };

  // Abrir modal para editar
  const handleOpenEdit = (provider: Provider) => {
    setSelectedProvider(provider);
    setModalOpen(true);
  };

  // Cerrar modal
  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedProvider(null);
  };

  // Enviar formulario (crear o actualizar)
  const handleSubmit = async (data: ProviderFormData) => {
    try {
      if (selectedProvider) {
        // Actualizar
        const result = await updateProvider(selectedProvider.id, {
          ...data,
          active: selectedProvider.active,
        });
        if (result) {
          handleCloseModal();
          await showSuccess('El proveedor ha sido actualizado exitosamente');
        }
      } else {
        // Crear
        const result = await createProvider(data);
        if (result) {
          handleCloseModal();
          await showSuccess('El proveedor ha sido creado exitosamente');
        }
      }
    } catch (err: any) {
      await showError(err.message || 'Error al guardar el proveedor');
    }
  };

  // Abrir diálogo de confirmación de eliminación
  const handleOpenDeleteDialog = (provider: Provider) => {
    setProviderToDelete(provider);
    setDeleteDialogOpen(true);
  };

  // Cerrar diálogo de eliminación
  const handleCloseDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setProviderToDelete(null);
  };

  // Confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!providerToDelete) return;

    const success = await deleteProvider(providerToDelete.id);
    handleCloseDeleteDialog();
    
    if (success) {
      await showSuccess('El proveedor ha sido dado de baja exitosamente');
    } else {
      await showError('Error al dar de baja al proveedor');
    }
  };

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <Container maxWidth="xl" sx={{ py: 4, flex: 1, px: { xs: 2, sm: 3, lg: 4 } }}>
        <Breadcrumbs items={[{ label: 'Proveedores' }]} />

        {/* Header con título y botón */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 3,
          }}
        >
          <Typography variant="h1" sx={{ color: 'text.primary', fontWeight: 800 }}>
            Proveedores
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={handleOpenCreate}
            sx={{ px: 3 }}
          >
            Agregar Proveedor
          </Button>
        </Box>

        {/* Mensaje de error general */}
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        <DataGridSearch
          searchTerm={searchTerm}
          onSearchChange={handleSearchChange}
          searchLabel="Buscar proveedores"
          searchPlaceholder="Buscar por nombre o acrónimo..."
        />

        {/* Card con tabla de proveedores */}
        <Card
          sx={{
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: 'none',
          }}
        >
          <CardContent sx={{ p: 0 }}>
            <DataGrid<Provider>
              columns={[
                {
                  id: 'name',
                  label: 'Nombre',
                  render: (provider) => (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 200 }}>
                      <Box
                        sx={{
                          width: 32,
                          height: 32,
                          borderRadius: 1.5,
                          bgcolor: 'rgba(189, 191, 220, 0.2)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#5BA9B3',
                          fontWeight: 700,
                          fontSize: '11px',
                          flexShrink: 0,
                        }}
                      >
                        {provider.acronym}
                      </Box>
                      <Typography sx={{ fontWeight: 600, fontSize: '14px', color: '#525252' }}>
                        {provider.name}
                      </Typography>
                    </Box>
                  ),
                },
                { id: 'acronym', label: 'Acrónimo', render: (provider) => <Typography variant="body2" color="text.secondary">{provider.acronym}</Typography> },
                {
                  id: 'contact',
                  label: 'Contacto',
                  render: (provider) => (
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography sx={{ fontSize: '13px', color: '#525252' }}>{provider.email}</Typography>
                      <Typography sx={{ fontSize: '12px', color: '#ADB0C8' }}>{provider.phone}</Typography>
                    </Box>
                  ),
                },
                { id: 'providerContactName', label: 'Gestor', render: (provider) => <Typography variant="body2" color="text.secondary">{provider.providerContactName}</Typography> },
                { id: 'depositPercentage', label: 'Anticipo %', align: 'center', render: (provider) => provider.depositPercentage != null ? `${provider.depositPercentage}%` : '-' },
                { id: 'finalPaymentDaysBefore', label: 'Días Finales', align: 'center', render: (provider) => provider.finalPaymentDaysBefore ?? '-' },
                {
                  id: 'active',
                  label: 'Estado',
                  render: (provider) => (
                    <Chip
                      label={provider.active ? 'Activo' : 'Inactivo'}
                      size="small"
                      sx={{
                        bgcolor: provider.active ? '#dcfce7' : 'rgba(189, 191, 220, 0.25)',
                        color: provider.active ? '#16a34a' : '#8B8DA8',
                        fontWeight: 700,
                        fontSize: '11px',
                        border: 'none',
                      }}
                    />
                  ),
                },
                {
                  id: 'actions',
                  label: 'Acciones',
                  align: 'right',
                  render: (provider) => (
                    <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                      <IconButton size="small" onClick={() => handleOpenEdit(provider)} title="Editar">
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleOpenDeleteDialog(provider)} title="Eliminar">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ),
                },
              ]}
              rows={providers}
              getRowId={(provider) => provider.id}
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
              emptyMessage={searchTerm ? 'No se encontraron proveedores que coincidan con la búsqueda' : 'No hay proveedores registrados'}
              loadingMessage="Cargando proveedores..."
              minWidth={900}
            />
          </CardContent>
        </Card>
      </Container>
      <Footer />

      {/* Modal de crear/editar proveedor */}
      <ProviderFormModal
        open={modalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSubmit}
        provider={selectedProvider}
        isLoading={loading}
      />

      {/* Diálogo de confirmación de eliminación */}
      <Dialog
        open={deleteDialogOpen}
        onClose={handleCloseDeleteDialog}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Confirmar Eliminación</DialogTitle>
        <DialogContent>
          <DialogContentText>
            ¿Está seguro que desea dar de baja al proveedor{' '}
            <strong>{providerToDelete?.name}</strong>?
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button
            onClick={handleCloseDeleteDialog}
            variant="outlined"
            color="inherit"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmDelete}
            variant="contained"
            color="error"
            isLoading={loading}
          >
            Eliminar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}