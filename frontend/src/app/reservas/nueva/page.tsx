/**
 * Sale Form Page
 * Formulario para crear o editar ventas/reservas
 */

'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react';
import {
  Box,
  Typography,
  Alert,
  CircularProgress,
  FormControlLabel,
  FormHelperText,
  Checkbox,
  IconButton,
  Tooltip,
  Switch,
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { InputNumber } from 'primereact/inputnumber';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm, Controller, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Header } from '@/components/shared/Header';
import { Footer } from '@/components/shared/Footer';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DateInput } from '@/components/ui/DateInput';
import { ClientFormModal } from '@/components/shared/ClientFormModal';
import { ProviderFormModal } from '@/components/shared/ProviderFormModal';
import { PagedAutocomplete } from '@/components/shared/PagedAutocomplete';
import { PendingFieldsModal } from '@/components/shared/PendingFieldsModal';
import { SaleProvidersField } from '@/components/features/sale/SaleProvidersField';
import { saleService } from '@/services/saleService';
import { clientService } from '@/services/clientService';
import { providerService } from '@/services/providerService';
import { useClients } from '@/hooks/useClients';
import { useProviders } from '@/hooks/useProviders';
import { useAlert } from '@/hooks/useAlert';
import { formatCurrency } from '@/lib/formatCurrency';
import { toOptionalNumber } from '@/lib/optionalNumber';
import {
  collectPendingFields,
  needsProvider,
  normalizeSalePayload,
  type PendingField,
} from '@/lib/saleSubmit';
import {
  CreateSaleSchema,
  UpdateSaleSchema,
  type CreateSaleFormData,
  type UpdateSaleFormData,
  type SaleProviderItem,
} from '@/types/sale';
import { ClientFormData, ProviderFormData } from '@/lib/validationSchemas';
import { Provider } from '@/types/provider';

function SaleFormContent({ saleId: saleIdProp }: { saleId: string | null }) {
  const router = useRouter();
  const saleId = saleIdProp;
  const isEditing = !!saleId;

  const [loading, setLoading] = useState(false);
  const [loadingSale, setLoadingSale] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [pendingFields, setPendingFields] = useState<PendingField[]>([]);
  const [isLiquidationOverdue, setIsLiquidationOverdue] = useState(false);
  const [selectedProviders, setSelectedProviders] = useState<Provider[]>([]);

  const { createClient, loading: clientsLoading } = useClients({ enabled: false });
  const { createProvider, loading: providersLoading } = useProviders({ enabled: false });
  const { showSuccess, showError } = useAlert();

  const {
    register,
    handleSubmit,
    control,
    watch,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<CreateSaleFormData | UpdateSaleFormData>({
    resolver: zodResolver(isEditing ? UpdateSaleSchema : CreateSaleSchema) as any,
    defaultValues: {
      clientId: 0,
      providers: [{ providerId: 0, reservationNumber: '' }],
      description: '',
      totalAmount: 0,
      isDollar: false,
      profitPercentage: undefined,
      splitCommission: false,
      commissionableAmount: undefined,
      exchangeRate: undefined,
      requiredDeposit: undefined,
      finalPaymentDueDate: undefined,
      travelDate: '',
      returnDate: undefined,
      status: 'Pendiente',
      active: true,
    },
  });

  // Observar cambios en campos para cálculos automáticos
  // React Hook Form esta documentado como incompatible con React Compiler;
  // el uso de watch() suscripto a re-renders es el patrón intencional del formulario.
  const travelDate = watch('travelDate');
  const totalAmount = watch('totalAmount');
  const isDollar = watch('isDollar');
  const finalPaymentDueDate = watch('finalPaymentDueDate');
  const profitPercentage = watch('profitPercentage');
  const splitCommission = watch('splitCommission');
  const commissionableAmount = watch('commissionableAmount');
  const commissionBase = splitCommission ? (commissionableAmount ?? 0) : totalAmount;
  const nonCommissionableAmount = Math.max(0, (totalAmount || 0) - (commissionableAmount ?? 0));
  const commissionExceedsTotal = !!splitCommission && (commissionableAmount ?? 0) > (totalAmount || 0);
  const commissionError = commissionExceedsTotal
    ? 'El monto comisionable no puede ser mayor al monto total'
    : errors.commissionableAmount?.message;
  const providersValue = watch('providers');
  const returnDateValue = watch('returnDate');
  const requiredDepositValue = watch('requiredDeposit');
  const exchangeRateValue = watch('exchangeRate');

  // Reglas (depósito, liquidación, ganancia) tomadas del PRIMER proveedor agregado.
  // Derivado reactivamente: sobrevive a altas, bajas y a la carga en modo edición.
  const firstProvider = useMemo(() => {
    const firstItem = (providersValue ?? []).find((p) => p.providerId > 0);
    if (!firstItem) return null;
    return selectedProviders.find((p) => p.id === firstItem.providerId) ?? null;
  }, [providersValue, selectedProviders]);

  const rememberProvider = useCallback((provider: Provider | null) => {
    if (!provider) return;
    setSelectedProviders((current) => [
      ...current.filter((item) => item.id !== provider.id),
      provider,
    ]);
  }, []);

  // Auto-precargar % de ganancia cuando cambia el primer proveedor (solo creación,
  // para no pisar ediciones manuales del usuario en re-renders).
  const prevFirstProviderId = useRef<number | null>(null);
  useEffect(() => {
    const id = firstProvider?.id ?? null;
    if (id !== prevFirstProviderId.current) {
      prevFirstProviderId.current = id;
      if (!isEditing && firstProvider?.profitPercentage !== undefined) {
        setValue('profitPercentage', firstProvider.profitPercentage);
      }
    }
  }, [firstProvider, isEditing, setValue]);

  // Cargar venta si está editando
  useEffect(() => {
    if (isEditing && saleId) {
      setLoadingSale(true);
      saleService
        .getById(Number(saleId))
        .then(async (sale) => {
          setValue('clientId', sale.clientId);
          const saleProviders = sale.providers?.length
            ? sale.providers.map(p => ({ providerId: p.providerId, reservationNumber: p.reservationNumber || '' }))
            : [{ providerId: sale.providerId || 0, reservationNumber: sale.reservationNumber || '' }];
          setValue('providers', saleProviders);
          const providerIds = [...new Set(saleProviders.map((provider) => provider.providerId).filter((id) => id > 0))];
          const providerDetails = await Promise.all(providerIds.map((id) => providerService.getById(id)));
          setSelectedProviders(providerDetails);
          setValue('description', sale.description || '');
          setValue('totalAmount', sale.totalAmount);
          setValue('isDollar', sale.isDollar);
          setValue('profitPercentage', sale.profitPercentage);
          setValue('splitCommission', sale.commissionableAmount != null);
          setValue('commissionableAmount', sale.commissionableAmount ?? undefined);
          setValue('exchangeRate', sale.exchangeRate);
          setValue('requiredDeposit', sale.requiredDeposit);
          setValue('finalPaymentDueDate', sale.finalPaymentDueDate || undefined);
          setValue('travelDate', sale.travelDate);
          setValue('returnDate', sale.returnDate || undefined);
          setValue('status', sale.status || 'Pendiente');
          setValue('active', sale.active);
        })
        .catch((err) => {
          setSubmitError(err.message || 'Error al cargar la venta');
        })
        .finally(() => {
          setLoadingSale(false);
        });
    }
  }, [isEditing, saleId, setValue]);

  // Verificar si la fecha de liquidación es pasada
  useEffect(() => {
    if (finalPaymentDueDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Resetear horas para comparar solo fechas
      const dueDate = new Date(finalPaymentDueDate);
      dueDate.setHours(0, 0, 0, 0);
      setIsLiquidationOverdue(dueDate < today);
    } else {
      setIsLiquidationOverdue(false);
    }
  }, [finalPaymentDueDate]);

  // Flag de edición manual: si el usuario captura el Pago Inicial a mano,
  // los autocompletados automáticos ya no lo pisan.
  const depositTouched = useRef(false);

  // Aplica el % de anticipo del primer proveedor al Pago Inicial.
  // Retorna true si precargó el valor.
  const applyDepositFromFirstProvider = (total: number, currentDeposit: number | undefined) => {
    if (!firstProvider || total <= 0 || !firstProvider.depositPercentage) return false;
    if (isEditing && currentDeposit !== undefined && currentDeposit !== null && currentDeposit > 0) return false;
    if (isDollar && (!exchangeRateValue || exchangeRateValue <= 0)) return false;
    if (depositTouched.current) return false;
    const calculated = saleService.calculateRequiredDeposit(
      total,
      firstProvider.depositPercentage,
      isDollar ? exchangeRateValue : undefined,
    );
    if (calculated === null || calculated === undefined) return false;
    setValue('requiredDeposit', calculated);
    return true;
  };

  // Handler para calcular pago inicial cuando el total pierde el foco
  // (usa las reglas del primer proveedor agregado)
  const handleTotalBlur = () => {
    applyDepositFromFirstProvider(totalAmount, requiredDepositValue);
  };

  // Si el total ya tiene monto y luego se agrega (o cambia) el primer proveedor,
  // precargar el Pago Inicial con sus reglas. También cubre la carga en edición.
  const prevDepositProviderId = useRef<number | null>(null);
  useEffect(() => {
    const id = firstProvider?.id ?? null;
    if (id !== prevDepositProviderId.current) {
      prevDepositProviderId.current = id;
      // Cambiaron las reglas: permitir un nuevo autocompletado.
      depositTouched.current = false;
    }
    applyDepositFromFirstProvider(totalAmount, requiredDepositValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstProvider, totalAmount, exchangeRateValue, isDollar]);

  // Handlers para el modal de cliente
  const handleOpenClientModal = () => {
    setClientModalOpen(true);
  };

  const handleCloseClientModal = () => {
    setClientModalOpen(false);
  };

  const handleCreateClient = async (data: ClientFormData) => {
    try {
      const newClient = await createClient(data);
      if (newClient) {
        handleCloseClientModal();
        // Auto-seleccionar el cliente recién creado
        setValue('clientId', newClient.id);
        await showSuccess('Cliente creado exitosamente');
      }
    } catch (err: any) {
      await showError(err.message || 'Error al crear cliente');
      throw err; // Re-lanzar el error para que el modal no se cierre
    }
  };

  // Alta rápida de proveedor sin salir del formulario.
  // Al guardar, se agrega automáticamente a la lista de proveedores de la reserva.
  const handleOpenProviderModal = () => {
    setPendingModalOpen(false);
    setProviderModalOpen(true);
  };

  const handleCloseProviderModal = () => {
    setProviderModalOpen(false);
  };

  const handleCreateProvider = async (data: ProviderFormData) => {
    try {
      const newProvider = await createProvider(data);
      if (newProvider) {
        handleCloseProviderModal();
        const current = (getValues('providers') ?? []).filter((p) => p.providerId > 0);
        setSelectedProviders((providers) => [
          ...providers.filter((provider) => provider.id !== newProvider.id),
          newProvider,
        ]);
        setValue('providers', [
          ...current,
          { providerId: newProvider.id, reservationNumber: '' },
        ]);
        await showSuccess('Proveedor creado y agregado a la reserva');
      }
    } catch (err: any) {
      await showError(err.message || 'Error al crear proveedor');
      throw err; // Re-lanzar el error para que el modal no se cierre
    }
  };

  const onSubmit = async (data: CreateSaleFormData | UpdateSaleFormData) => {
    if (commissionExceedsTotal) return;
    setSubmitError(null);
    setLoading(true);

    try {
      // Normaliza '' -> undefined y NaN -> undefined para que el backend
      // (DateTime? / decimal?) no rechace el payload con 400.
      const payload = normalizeSalePayload(data);
      if (isEditing && saleId) {
        await saleService.update(Number(saleId), payload as unknown as UpdateSaleFormData);
      } else {
        await saleService.create(payload as unknown as CreateSaleFormData);
      }

      router.push('/reservas');
    } catch (err: any) {
      setSubmitError(err.message || 'Error al guardar la venta');
    } finally {
      setLoading(false);
    }
  };

  // La validación Zod falló (ej. sin proveedor agregado): mostrar el modal
  // con los campos pendientes en lugar de parecer que el botón no hace nada.
  const onInvalid = (formErrors: FieldErrors<CreateSaleFormData | UpdateSaleFormData>) => {
    const pending = collectPendingFields(formErrors);
    setPendingFields(pending);
    setSubmitError(null);
    setPendingModalOpen(pending.length > 0);
  };

  const handleCancel = () => {
    router.push('/reservas');
  };

  if (loadingSale) {
    return (
      <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Header />
        <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <CircularProgress sx={{ color: 'primary.main' }} />
        </Box>
        <Footer />
      </Box>
    );
  }

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />

      <Box sx={{ flex: 1, maxWidth: '896px', mx: 'auto', width: '100%', px: 3, py: 4 }}>
        <Breadcrumbs
          items={[
            { label: 'Reservas', href: '/reservas' },
            { label: isEditing ? 'Editar Reserva' : 'Nueva Reserva' },
          ]}
        />

        {/* Page Title */}
        <Box sx={{ mb: 4 }}>
          <Typography sx={{ fontSize: '1.875rem', fontWeight: 800, color: '#525252', lineHeight: 1.2 }}>
            {isEditing ? 'Editar Reserva' : 'Crear Nueva Reserva'}
          </Typography>
          <Typography sx={{ fontSize: '0.875rem', color: '#8B8DA8', mt: 0.5 }}>
            {isEditing
              ? 'Actualiza los datos de la reserva.'
              : 'Completa los datos para registrar el paquete de viaje.'}
          </Typography>
        </Box>

        {submitError && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: '10px' }}>
            {submitError}
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>

            {/* ── Sección 1: Cliente & Proveedor ── */}
            <Box
              sx={{
                bgcolor: '#ffffff',
                border: '1px solid #D8DAEA',
                borderRadius: '12px',
                p: 3,
              }}
            >
              {/* Section header */}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  pb: 2,
                  mb: 3,
                  borderBottom: '1px solid #D8DAEA',
                }}
              >
                <span className="material-symbols-outlined" style={{ color: '#5BA9B3', fontSize: '20px', lineHeight: 1 }}>
                  handshake
                </span>
                <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: '#525252' }}>
                  Cliente &amp; Información del Proveedor
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* Cliente titular — ancho completo (prototipo multi-proveedor) */}
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <span className="material-symbols-outlined" style={{ color: '#8B8DA8', fontSize: '18px', lineHeight: 1 }}>
                        person
                      </span>
                      <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: '#525252' }}>
                        Cliente Titular
                      </Typography>
                    </Box>
                    <Button variant="text" onClick={handleOpenClientModal} sx={{ color: '#5BA9B3', fontWeight: 600, px: 1 }}>
                      + Nuevo Cliente Rápido
                    </Button>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-end' }}>
                    <Box sx={{ flex: 1 }}>
                      <Controller
                        name="clientId"
                        control={control}
                        render={({ field }) => (
                          <PagedAutocomplete
                            label="Seleccionar Cliente"
                            valueId={Number(field.value) || 0}
                            fetchPage={clientService.getAll}
                            fetchById={clientService.getById}
                            getOptionLabel={(client) => `${client.name} ${client.lastName}${client.email ? ` (${client.email})` : ''}`}
                            onChange={(client) => field.onChange(client?.id ?? 0)}
                            error={!!errors.clientId}
                            helperText={errors.clientId?.message}
                          />
                        )}
                      />
                    </Box>
                    <Tooltip title="Ver directorio de clientes">
                      <IconButton
                        onClick={() => router.push('/clientes')}
                        sx={{
                          mb: '2px',
                          color: '#8B8DA8',
                          width: 44,
                          height: 44,
                          borderRadius: '10px',
                          border: '1px solid #D8DAEA',
                          flexShrink: 0,
                          '&:hover': { color: '#5BA9B3', borderColor: '#5BA9B3', bgcolor: 'rgba(91,169,179,0.08)' },
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                          visibility
                        </span>
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>

                {/* Proveedores del paquete — ancho completo */}
                <Box>
                  <Controller
                    name="providers"
                    control={control}
                    render={({ field }) => {
                      const providersError = errors.providers as unknown as
                        | { message?: string; root?: { message?: string }; [index: number]: { providerId?: { message?: string } } }
                        | undefined;
                      const topError = providersError?.message ?? providersError?.root?.message;
                      // Error anidado (ej. providers[0].providerId): antes no se
                      // mostraba en ningún lado y el botón parecía no hacer nada.
                      const itemError = Array.isArray(providersError)
                        ? (providersError as Array<{ providerId?: { message?: string } }>)
                            .map((item) => item?.providerId?.message)
                            .find((msg) => !!msg)
                        : (providersError?.[0] as { providerId?: { message?: string } } | undefined)?.providerId?.message;
                      return (
                        <SaleProvidersField
                          value={field.value as SaleProviderItem[]}
                          onChange={field.onChange}
                          providers={selectedProviders}
                          readOnly={isEditing}
                          error={topError}
                          itemError={itemError}
                          onProviderSelect={(provider) => rememberProvider(provider)}
                          onRequestNewProvider={handleOpenProviderModal}
                        />
                      );
                    }}
                  />
                </Box>
              </Box>
            </Box>

            {/* ── Sección 2: Detalles del Paquete ── */}
            <Box
              sx={{
                bgcolor: '#ffffff',
                border: '1px solid #D8DAEA',
                borderRadius: '12px',
                p: 3,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  pb: 2,
                  mb: 3,
                  borderBottom: '1px solid #D8DAEA',
                }}
              >
                <span className="material-symbols-outlined" style={{ color: '#5BA9B3', fontSize: '20px', lineHeight: 1 }}>
                  inventory_2
                </span>
                <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: '#525252' }}>
                  Detalles del Paquete
                </Typography>
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 3, mb: 3 }}>
                {/* Total */}
                <Controller
                  name="totalAmount"
                  control={control}
                  render={({ field }) => (
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography
                        component="label"
                        sx={{
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          color: errors.totalAmount ? '#ef4444' : '#525252',
                          mb: 0.75,
                          display: 'block',
                        }}
                      >
                        Monto Total
                      </Typography>
                      <InputNumber
                        value={field.value ?? null}
                        onValueChange={(e) => {
                          field.onChange(e.value ?? 0);
                        }}
                        onBlur={() => {
                          field.onBlur();
                          handleTotalBlur();
                        }}
                        mode="decimal"
                        prefix="$ "
                        useGrouping
                        minFractionDigits={2}
                        maxFractionDigits={2}
                        min={0}
                        unstyled
                        placeholder="$ 0.00"
                        inputStyle={{
                          width: '100%',
                          height: '44px',
                          borderRadius: '8px',
                          padding: '0 12px',
                          fontSize: '14px',
                          fontFamily: '"Public Sans", system-ui, sans-serif',
                          color: '#525252',
                          boxSizing: 'border-box',
                          border: `1px solid ${errors.totalAmount ? '#ef4444' : '#D8DAEA'}`,
                          background: '#ffffff',
                          outline: 'none',
                          transition: 'border-color 0.2s, box-shadow 0.2s',
                        }}
                      />
                      {errors.totalAmount && (
                        <FormHelperText error sx={{ mx: 0, mt: 0.5 }}>
                          {errors.totalAmount.message}
                        </FormHelperText>
                      )}
                    </Box>
                  )}
                />

                {/* Toggle USD */}
                <Box>
                  <Typography
                    sx={{ fontSize: '0.875rem', fontWeight: 600, color: '#525252', mb: 0.75, display: 'block' }}
                  >
                    Moneda (¿USD?)
                  </Typography>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      height: '44px',
                    }}
                  >
                    <Controller
                      name="isDollar"
                      control={control}
                      render={({ field }) => (
                        <Switch
                          checked={field.value}
                          onChange={(e) => {
                            field.onChange(e.target.checked);
                            // Al volver a MXN se limpia el tipo de cambio: si no,
                            // un valor previo (o NaN) deja en error un campo que ya
                            // no aplica, aunque el usuario vea "MXN".
                            if (!e.target.checked) {
                              setValue('exchangeRate', undefined);
                              clearErrors('exchangeRate');
                            }
                          }}
                          sx={{
                            '& .MuiSwitch-switchBase.Mui-checked': { color: '#5BA9B3' },
                            '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#5BA9B3' },
                          }}
                        />
                      )}
                    />
                    <Typography sx={{ fontSize: '0.875rem', color: '#8B8DA8', fontWeight: 500 }}>
                      {isDollar ? 'USD Activo' : 'MXN'}
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {/* Desglose comisionable / no comisionable */}
              <Box sx={{ mb: 3 }}>
                <Controller
                  name="splitCommission"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={!!field.value}
                          onChange={(e) => {
                            field.onChange(e.target.checked);
                            if (!e.target.checked) setValue('commissionableAmount', undefined);
                          }}
                          sx={{ color: '#D8DAEA', '&.Mui-checked': { color: '#5BA9B3' } }}
                        />
                      }
                      label={
                        <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: '#525252' }}>
                          Desglosar monto comisionable
                        </Typography>
                      }
                    />
                  )}
                />
                {splitCommission && (
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 3, mt: 1 }}>
                    <Controller
                      name="commissionableAmount"
                      control={control}
                      render={({ field }) => (
                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                          <Typography
                            component="label"
                            sx={{
                              fontSize: '0.875rem',
                              fontWeight: 600,
                              color: commissionError ? '#ef4444' : '#525252',
                              mb: 0.75,
                              display: 'block',
                            }}
                          >
                            Monto comisionable
                          </Typography>
                          <InputNumber
                            value={field.value ?? null}
                            onValueChange={(e) => field.onChange(e.value ?? undefined)}
                            onBlur={field.onBlur}
                            mode="decimal"
                            prefix="$ "
                            useGrouping
                            minFractionDigits={2}
                            maxFractionDigits={2}
                            min={0}
                            unstyled
                            placeholder="$ 0.00"
                            inputStyle={{
                              width: '100%',
                              height: '44px',
                              borderRadius: '8px',
                              padding: '0 12px',
                              fontSize: '14px',
                              fontFamily: '"Public Sans", system-ui, sans-serif',
                              color: '#525252',
                              boxSizing: 'border-box',
                              border: `1px solid ${commissionError ? '#ef4444' : '#D8DAEA'}`,
                              background: '#ffffff',
                              outline: 'none',
                              transition: 'border-color 0.2s, box-shadow 0.2s',
                            }}
                          />
                          <FormHelperText error={!!commissionError} sx={{ mx: 0, mt: 0.5 }}>
                            {commissionError || 'Parte del total sobre la que se calcula la comisión'}
                          </FormHelperText>
                        </Box>
                      )}
                    />
                    <Box>
                      <Typography
                        sx={{ fontSize: '0.875rem', fontWeight: 600, color: '#525252', mb: 0.75, display: 'block' }}
                      >
                        Monto no comisionable
                      </Typography>
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          height: '44px',
                          px: 1.5,
                          bgcolor: 'rgba(189, 191, 220, 0.12)',
                          borderRadius: '8px',
                          border: '1px solid #D8DAEA',
                        }}
                      >
                        <Typography sx={{ fontSize: '1rem', fontWeight: 700, color: '#525252' }}>
                          {formatCurrency(nonCommissionableAmount, isDollar)}
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                )}
              </Box>

              {/* Descripción */}
              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    label="Descripción"
                    multiline
                    rows={4}
                    placeholder="Ingresa detalles de la reserva, solicitudes especiales o notas..."
                    error={!!errors.description}
                    helperText={errors.description?.message || 'Ej: Reserva Paq. Rivera Maya - 3 días, 2 noches'}
                  />
                )}
              />

              {/* % de Ganancia y Valor Ganancia */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
                <Controller
                  name="profitPercentage"
                  control={control}
                  render={({ field }) => (
                    <Input
                      {...field}
                      value={field.value ?? ''}
                      label="% de Ganancia"
                      type="number"
                      placeholder="10"
                      inputProps={{ step: '0.01', min: '0', max: '100' }}
                      InputProps={{
                        endAdornment: (
                          <Typography sx={{ fontSize: '14px', color: '#ADB0C8', pr: 0.5 }}>%</Typography>
                        ),
                      }}
                      error={!!(errors as any).profitPercentage}
                      helperText={
                        (errors as any).profitPercentage?.message ||
                        (firstProvider?.profitPercentage !== undefined
                          ? `Precargado del proveedor (${firstProvider.profitPercentage}%)`
                          : 'Editable por reserva')
                      }
                      onChange={(e: any) => {
                        const val = e.target.value === '' ? undefined : Number(e.target.value);
                        field.onChange(val);
                      }}
                    />
                  )}
                />
                <Box>
                  <Typography
                    sx={{ fontSize: '0.875rem', fontWeight: 600, color: '#525252', mb: 0.75, display: 'block' }}
                  >
                    Valor de Ganancia
                  </Typography>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      height: '44px',
                      px: 1.5,
                      bgcolor: 'rgba(189, 191, 220, 0.12)',
                      borderRadius: '8px',
                      border: '1px solid #D8DAEA',
                    }}
                  >
                    <Typography sx={{ fontSize: '1rem', fontWeight: 700, color: '#16a34a' }}>
                      {profitPercentage && commissionBase > 0
                        ? formatCurrency(commissionBase * profitPercentage / 100, isDollar)
                        : '—'}
                    </Typography>
                    {profitPercentage && commissionBase > 0 && (
                      <Typography sx={{ fontSize: '0.75rem', color: '#8B8DA8', ml: 1 }}>
                        ({profitPercentage}% de {formatCurrency(commissionBase, isDollar)})
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Box>
            </Box>

            {/* ── Sección 3: Fechas & Pago ── */}
            <Box
              sx={{
                bgcolor: '#ffffff',
                border: '1px solid #D8DAEA',
                borderRadius: '12px',
                p: 3,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  pb: 2,
                  mb: 3,
                  borderBottom: '1px solid #D8DAEA',
                }}
              >
                <span className="material-symbols-outlined" style={{ color: '#5BA9B3', fontSize: '20px', lineHeight: 1 }}>
                  event
                </span>
                <Typography sx={{ fontSize: '1.05rem', fontWeight: 700, color: '#525252' }}>
                  Fechas &amp; Pago
                </Typography>
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 3, mb: 3 }}>
                {/* Fecha de Viaje */}
                <Controller
                  name="travelDate"
                  control={control}
                  render={({ field }) => (
                    <DateInput
                      label="Fecha de Viaje"
                      value={field.value}
                      onChange={(val) => {
                        field.onChange(val);
                        // Calcular fecha de liquidación automáticamente (reglas del primer proveedor)
                        if (firstProvider && val && firstProvider.finalPaymentDaysBefore) {
                          const calculatedDate = saleService.calculateFinalPaymentDate(
                            val,
                            firstProvider.finalPaymentDaysBefore
                          );
                          if (calculatedDate) setValue('finalPaymentDueDate', calculatedDate);
                        }
                        // Precargar retorno con la fecha de viaje (si está vacío o quedó
                        // anterior al viaje) para que el datepicker abra ubicado cerca.
                        // Comparación lexicográfica válida para ISO YYYY-MM-DD.
                        if (val && (!returnDateValue || returnDateValue < val)) {
                          setValue('returnDate', val);
                        }
                      }}
                      onBlur={field.onBlur}
                      error={!!errors.travelDate}
                      helperText={(errors.travelDate as any)?.message}
                      minDate={new Date()}
                      required
                    />
                  )}
                />

                {/* Fecha de Retorno */}
                <Controller
                  name="returnDate"
                  control={control}
                  render={({ field }) => (
                    <DateInput
                      label="Fecha de Retorno"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={!!errors.returnDate}
                      helperText={(errors.returnDate as any)?.message || 'Opcional: Para avisar al vendedor'}
                      minDate={travelDate ? new Date(travelDate + 'T00:00:00') : new Date()}
                    />
                  )}
                />

                {/* Fecha Límite de Liquidación */}
                <Box>
                  <Controller
                    name="finalPaymentDueDate"
                    control={control}
                    render={({ field }) => (
                      <DateInput
                        label="Fecha Límite de Liquidación"
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.finalPaymentDueDate || isLiquidationOverdue}
                        helperText={
                          (errors.finalPaymentDueDate as any)?.message ||
                          (firstProvider?.finalPaymentDaysBefore
                            ? `Auto: ${firstProvider.finalPaymentDaysBefore} días antes`
                            : 'Opcional: Ajustable manualmente')
                        }
                        maxDate={travelDate ? new Date(travelDate + 'T00:00:00') : undefined}
                      />
                    )}
                  />
                  {isLiquidationOverdue && (
                    <Alert
                      severity="warning"
                      icon={<WarningAmberIcon />}
                      sx={{ mt: 1, borderRadius: '8px', fontSize: '0.8rem' }}
                    >
                      La fecha ya pasó. El Pago Inicial debe cubrir el 100%.
                    </Alert>
                  )}
                </Box>
              </Box>

              {/* Tipo de Cambio antes del Pago Inicial para calcular el equivalente */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
                {isDollar && (
                  <Input
                    label="Tipo de Cambio (USD a MXN)"
                    type="number"
                    placeholder="Ej. 20.50"
                    inputProps={{ step: '0.01', min: '0' }}
                    {...register('exchangeRate', { setValueAs: toOptionalNumber })}
                    error={!!errors.exchangeRate}
                    helperText={errors.exchangeRate?.message || 'Ejemplo: 20.50'}
                    required
                  />
                )}
                {!isEditing && (
                  <Controller
                    name="requiredDeposit"
                    control={control}
                    render={({ field }) => (
                      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                        <Typography
                          component="label"
                          sx={{
                            fontSize: '0.875rem',
                            fontWeight: 600,
                            color: errors.requiredDeposit ? '#ef4444' : '#525252',
                            mb: 0.75,
                            display: 'block',
                          }}
                        >
                          Pago Inicial{' (MXN)'}
                        </Typography>
                        <InputNumber
                          value={isDollar
                            ? exchangeRateValue && exchangeRateValue > 0
                              ? (field.value ?? 0) * exchangeRateValue
                              : null
                            : field.value ?? null}
                          onValueChange={(e) => {
                            const amount = e.value ?? 0;
                            field.onChange(
                              isDollar && exchangeRateValue && exchangeRateValue > 0
                                ? Math.round((amount / exchangeRateValue) * 100) / 100
                                : amount,
                            );
                            depositTouched.current = true;
                          }}
                          onBlur={field.onBlur}
                          mode="decimal"
                          prefix="$ "
                          useGrouping
                          minFractionDigits={2}
                          maxFractionDigits={2}
                          min={0}
                          disabled={isDollar && (!exchangeRateValue || exchangeRateValue <= 0)}
                          unstyled
                          placeholder="$ 0.00"
                          inputStyle={{
                            width: '100%',
                            height: '44px',
                            borderRadius: '8px',
                            padding: '0 12px',
                            fontSize: '14px',
                            fontFamily: '"Public Sans", system-ui, sans-serif',
                            color: '#525252',
                            boxSizing: 'border-box',
                            border: `1px solid ${errors.requiredDeposit ? '#ef4444' : '#D8DAEA'}`,
                            background: '#ffffff',
                            outline: 'none',
                            transition: 'border-color 0.2s, box-shadow 0.2s',
                          }}
                        />
                        <FormHelperText error={!!errors.requiredDeposit} sx={{ mx: 0, mt: 0.5 }}>
                          {errors.requiredDeposit?.message ||
                            (isDollar && (!exchangeRateValue || exchangeRateValue <= 0)
                              ? 'Captura el tipo de cambio para ingresar el pago en MXN'
                              : firstProvider
                              ? firstProvider.depositPercentage
                                ? `Calculado automáticamente (${firstProvider.depositPercentage}%)`
                                : 'El proveedor no tiene % de anticipo configurado'
                              : 'Opcional: Se puede calcular automáticamente')}
                        </FormHelperText>
                        {isDollar && exchangeRateValue && exchangeRateValue > 0 && requiredDepositValue !== undefined && (
                          <FormHelperText sx={{ mx: 0, mt: 0.5 }}>
                            Equivalente: {formatCurrency(requiredDepositValue, true)}
                          </FormHelperText>
                        )}
                      </Box>
                    )}
                  />
                )}
              </Box>

              {/* Activo (solo edición) */}
              {isEditing && (
                <Box sx={{ mt: 3 }}>
                  <Controller
                    name="active"
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={field.value}
                            onChange={(e) => field.onChange(e.target.checked)}
                            sx={{ color: '#D8DAEA', '&.Mui-checked': { color: '#5BA9B3' } }}
                          />
                        }
                        label={
                          <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: '#525252' }}>
                            Reserva activa
                          </Typography>
                        }
                      />
                    )}
                  />
                </Box>
              )}
            </Box>

            {/* ── Botones de acción ── */}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, pt: 1 }}>
              <Button onClick={handleCancel} variant="outlined" disabled={loading}>
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                disabled={loading}
                startIcon={
                  loading ? undefined : (
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>save</span>
                  )
                }
              >
                {loading ? (
                  <CircularProgress size={22} sx={{ color: '#fff' }} />
                ) : isEditing ? (
                  'Actualizar Reserva'
                ) : (
                  'Crear Reserva'
                )}
              </Button>
            </Box>

          </Box>
        </form>
      </Box>

      {/* Modal para agregar cliente */}
      <ClientFormModal
        open={clientModalOpen}
        onClose={handleCloseClientModal}
        onSubmit={handleCreateClient}
        isLoading={clientsLoading}
      />

      {/* Modal para agregar proveedor sin salir del formulario */}
      <ProviderFormModal
        open={providerModalOpen}
        onClose={handleCloseProviderModal}
        onSubmit={handleCreateProvider}
        isLoading={providersLoading}
      />

      {/* Modal con los campos pendientes de capturar */}
      <PendingFieldsModal
        open={pendingModalOpen}
        onClose={() => setPendingModalOpen(false)}
        pendingFields={pendingFields}
        showAddProviderAction={needsProvider(pendingFields)}
        onAddProvider={handleOpenProviderModal}
      />

      <Footer />
    </Box>
  );
}

/**
 * Controlador que lee searchParams y fuerza remonte del formulario
 * mediante key cuando cambia el saleId (navegación crear ↔ editar)
 */
function SaleFormController() {
  const searchParams = useSearchParams();
  const saleId = searchParams.get('id');
  return <SaleFormContent key={saleId || 'create'} saleId={saleId} />;
}

export default function SaleFormPage() {
  return (
    <Suspense fallback={
      <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Header />
        <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <CircularProgress sx={{ color: 'primary.main' }} />
        </Box>
        <Footer />
      </Box>
    }>
      <SaleFormController />
    </Suspense>
  );
}
