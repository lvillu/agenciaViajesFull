/**
 * Clientes Page
 * Gestión completa de clientes (CRUD)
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Chip,
} from '@mui/material';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { Header } from '@/components/shared/Header';
import { Footer } from '@/components/shared/Footer';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { ClientFormModal } from '@/components/shared/ClientFormModal';
import { useClients } from '@/hooks/useClients';
import { useAlert } from '@/hooks/useAlert';
import { Client } from '@/types/client';
import { ClientFormData } from '@/lib/validationSchemas';
import { DataGrid, DataGridSearch } from '@/components/ui/DataGrid';

export default function ClientesPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const handleSearchChange = useCallback((value: string) => {
    setPage(1);
    setSearchTerm(value);
  }, []);

  const {
    clients,
    totalCount,
    loading,
    error,
    createClient,
    updateClient,
    deleteClient,
  } = useClients({ page, pageSize, searchTerm });

  const { showSuccess, showError } = useAlert();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  // Abrir modal para crear
  const handleOpenCreate = () => {
    setSelectedClient(null);
    setModalOpen(true);
  };

  // Abrir modal para editar
  const handleOpenEdit = (client: Client) => {
    setSelectedClient(client);
    setModalOpen(true);
  };

  // Cerrar modal
  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedClient(null);
  };

  // Enviar formulario (crear o actualizar)
  const handleSubmit = async (data: ClientFormData) => {
    try {
      if (selectedClient) {
        await updateClient(selectedClient.id, {
          ...data,
          active: selectedClient.active,
        });
        handleCloseModal();
        await showSuccess('El cliente ha sido actualizado exitosamente');
      } else {
        await createClient(data);
        handleCloseModal();
        await showSuccess('El cliente ha sido creado exitosamente');
      }
    } catch (err: any) {
      await showError(err.message || 'Error al guardar el cliente');
    }
  };

  // Abrir diálogo de confirmación de eliminación
  const handleOpenDeleteDialog = (client: Client) => {
    setClientToDelete(client);
    setDeleteDialogOpen(true);
  };

  // Cerrar diálogo de eliminación
  const handleCloseDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setClientToDelete(null);
  };

  // Confirmar eliminación
  const handleConfirmDelete = async () => {
    if (!clientToDelete) return;

    const success = await deleteClient(clientToDelete.id);
    handleCloseDeleteDialog();
    
    if (success) {
      await showSuccess('El cliente ha sido dado de baja exitosamente');
    } else {
      await showError('Error al dar de baja al cliente');
    }
  };

  // Formatear fecha de nacimiento
  const formatBirthDate = (birthDate?: string): string => {
    if (!birthDate) return 'N/A';
    try {
      const date = new Date(birthDate);
      return date.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return 'N/A';
    }
  };

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <Container maxWidth="xl" sx={{ py: 4, flex: 1, px: { xs: 2, sm: 3, lg: 4 } }}>
        <Breadcrumbs items={[{ label: 'Clientes' }]} />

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
            Clientes
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<PersonAddAlt1Icon />}
            onClick={handleOpenCreate}
            sx={{ px: 3 }}
          >
            Agregar Cliente
          </Button>
        </Box>

        <DataGridSearch
          searchTerm={searchTerm}
          onSearchChange={handleSearchChange}
          searchLabel="Buscar clientes"
          searchPlaceholder="Buscar clientes por nombre o apellido..."
        />

        {/* Card con tabla de clientes */}
        <Card
          sx={{
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: 'none',
          }}
        >
          <CardContent sx={{ p: 0 }}>
            <DataGrid<Client>
              columns={[
                { id: 'name', label: 'Nombre', render: (client) => <Typography variant="body1" sx={{ fontWeight: 500 }}>{client.name}</Typography> },
                { id: 'lastName', label: 'Apellido', render: (client) => <Typography variant="body1" sx={{ fontWeight: 500 }}>{client.lastName}</Typography> },
                { id: 'email', label: 'Email', render: (client) => <Typography variant="body2" color="text.secondary">{client.email}</Typography> },
                { id: 'phone', label: 'Teléfono', render: (client) => <Typography variant="body2" color="text.secondary">{client.phone}</Typography> },
                { id: 'address', label: 'Dirección', render: (client) => <Typography variant="body2" color="text.secondary">{client.address || 'N/A'}</Typography> },
                { id: 'birthDate', label: 'Fecha Nac.', render: (client) => <Typography variant="body2" color="text.secondary">{formatBirthDate(client.birthDate)}</Typography> },
                {
                  id: 'active',
                  label: 'Estado',
                  render: (client) => (
                    <Chip
                      label={client.active ? 'Activo' : 'Inactivo'}
                      size="small"
                      sx={{
                        bgcolor: client.active ? '#dcfce7' : 'rgba(189, 191, 220, 0.25)',
                        color: client.active ? '#16a34a' : '#8B8DA8',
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
                  align: 'center',
                  render: (client) => (
                    <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                      <IconButton size="small" onClick={() => handleOpenEdit(client)} title="Editar">
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleOpenDeleteDialog(client)} title="Eliminar">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ),
                },
              ]}
              rows={clients}
              getRowId={(client) => client.id}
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
              emptyMessage={searchTerm ? 'No se encontraron clientes que coincidan con la búsqueda' : 'No hay clientes registrados'}
              loadingMessage="Cargando clientes..."
            />
          </CardContent>
        </Card>
      </Container>
      <Footer />

      {/* Modal de crear/editar cliente */}
      <ClientFormModal
        open={modalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSubmit}
        client={selectedClient}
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
            ¿Está seguro que desea dar de baja al cliente{' '}
            <strong>{clientToDelete?.name} {clientToDelete?.lastName}</strong>?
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
