'use client';

import React, { useMemo, useState } from 'react';
import {
  Box,
  Typography,
  IconButton,
  FormHelperText,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { SaleProviderItem } from '@/types/sale';
import { Provider } from '@/types/provider';
import { PagedAutocomplete } from '@/components/shared/PagedAutocomplete';
import { providerService } from '@/services/providerService';
import { PageRequest } from '@/types/api';
import { DataGrid } from '@/components/ui/DataGrid';

interface SaleProvidersFieldProps {
  value: SaleProviderItem[];
  onChange: (providers: SaleProviderItem[]) => void;
  providers: Provider[];
  error?: string;
  /** Errores anidados por índice (ej. providers[0].providerId) que RHF no aplana. */
  itemError?: string;
  onProviderSelect?: (provider: Provider | null, index: number) => void;
  /** En edición los proveedores no se pueden modificar: oculta el alta y deshabilita eliminar. */
  readOnly?: boolean;
  /** Callback para abrir el alta rápida de proveedor desde este campo. */
  onRequestNewProvider?: () => void;
}

/** Conserva solo las claves que el backend acepta (id si venía). */
function toEmittable(item: SaleProviderItem): SaleProviderItem {
  if (item.id !== undefined) {
    return { id: item.id, providerId: item.providerId, reservationNumber: item.reservationNumber ?? '' };
  }
  return { providerId: item.providerId, reservationNumber: item.reservationNumber ?? '' };
}

const fetchProviderPage = (request: PageRequest) => providerService.getAll(request);
const fetchProviderById = (id: number) => providerService.getById(id);

export function SaleProvidersField({
  value,
  onChange,
  providers,
  error,
  itemError,
  onProviderSelect,
  readOnly = false,
  onRequestNewProvider,
}: SaleProvidersFieldProps) {
  const [draftProviderId, setDraftProviderId] = useState<number>(0);
  const [draftProvider, setDraftProvider] = useState<Provider | null>(null);
  const [draftKey, setDraftKey] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [gridPage, setGridPage] = useState(1);
  const [gridPageSize, setGridPageSize] = useState(10);

  const providerById = useMemo(() => {
    const map = new Map<number, Provider>();
    for (const p of providers) map.set(p.id, p);
    return map;
  }, [providers]);

  const validEntries = useMemo(
    () =>
      value
        .map((item: SaleProviderItem, originalIndex: number) => ({ item, originalIndex }))
        .filter((entry: { item: SaleProviderItem; originalIndex: number }) => entry.item.providerId > 0),
    [value],
  );

  const addedIds = useMemo(
    () => new Set(validEntries.map((e: { item: SaleProviderItem; originalIndex: number }) => e.item.providerId)),
    [validEntries],
  );

  const countLabel =
    validEntries.length === 1 ? '1 proveedor asociado' : `${validEntries.length} proveedores asociados`;

  const handleAdd = () => {
    if (draftProviderId === 0) {
      setLocalError('Selecciona un proveedor');
      return;
    }
    if (addedIds.has(draftProviderId)) {
      setLocalError('Ya agregado');
      return;
    }
    const found = draftProvider ?? providerById.get(draftProviderId) ?? null;
    const newItem: SaleProviderItem = {
      providerId: draftProviderId,
      reservationNumber: draftKey.trim(),
    };
    const kept = value.filter((v) => v.providerId > 0).map(toEmittable);
    const next = [...kept, newItem];
    onChange(next);
    if (onProviderSelect) onProviderSelect(found, next.length - 1);
    setGridPage(Math.ceil(next.length / gridPageSize));
    setDraftProviderId(0);
    setDraftProvider(null);
    setDraftKey('');
    setLocalError(null);
  };

  const handleRemove = (originalIndex: number) => {
    const remaining = value.filter((_, i) => i !== originalIndex);
    const remainingValid = remaining.filter((v) => v.providerId > 0);
    if (remainingValid.length === 0) {
      // El schema Zod exige min 1: reemplazar la última fila por una vacía.
      onChange([{ providerId: 0, reservationNumber: '' }]);
      return;
    }
    onChange(remaining.map(toEmittable));
  };

  const handleDraftProviderChange = (provider: Provider | null) => {
    setDraftProvider(provider);
    setDraftProviderId(provider?.id ?? 0);
    if (localError) setLocalError(null);
  };

  const handleDraftKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDraftKey(e.target.value);
  };

  return (
    <Box>
      {/* ── Encabezado ── */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 1.5 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          <Box
            component="span"
            className="material-symbols-outlined"
            aria-hidden
            sx={{ color: '#EC5B13', fontSize: '20px', lineHeight: 1.3 }}
          >
            auto_awesome
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700, color: '#525252', lineHeight: 1.3 }}>
              Proveedores del Paquete
            </Typography>
            <Typography sx={{ fontSize: '0.8125rem', color: '#8B8DA8', mt: 0.25, lineHeight: 1.4 }}>
              Agrega los proveedores del paquete con su clave de confirmación
            </Typography>
          </Box>
        </Box>
        <Box
          component="span"
          sx={{
            flexShrink: 0,
            px: 1.5,
            py: 0.5,
            borderRadius: '999px',
            bgcolor: '#F1F5F9',
            color: '#64748B',
            fontSize: '11px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            mt: 0.25,
          }}
        >
          {countLabel}
        </Box>
      </Box>

      {/* ── Tabla ── */}
      <Box
        sx={{
          border: '1px solid #E5E7EB',
          borderRadius: '12px',
          overflow: 'hidden',
          bgcolor: '#FFFFFF',
        }}
      >
        <DataGrid
          columns={[
            {
              id: 'provider',
              label: 'Proveedor',
              render: ({ item }) => {
                const provider = providerById.get(item.providerId) ?? null;
                const displayName = provider?.name ?? item.providerName ?? '—';
                const subParts: string[] = [];
                const acronym = provider?.acronym ?? item.providerAcronym;
                if (acronym) subParts.push(acronym);
                if (provider?.providerContactName) subParts.push(provider.providerContactName);
                return (
                  <Box>
                    <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: '#525252', lineHeight: 1.3 }}>
                      {displayName}
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: '#8B8DA8', lineHeight: 1.4 }}>
                      {subParts.length ? subParts.join(' · ') : '—'}
                    </Typography>
                  </Box>
                );
              },
            },
            {
              id: 'reservationNumber',
              label: 'Clave / Localizador',
              render: ({ item }) => {
                const key = (item.reservationNumber ?? '').trim();
                return key ? (
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-block',
                      px: 1,
                      py: 0.5,
                      borderRadius: '6px',
                      bgcolor: '#F1F5F9',
                      color: '#525252',
                      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
                      fontSize: '12px',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {key}
                  </Box>
                ) : '—';
              },
            },
            {
              id: 'actions',
              label: 'Acciones',
              align: 'center',
              render: ({ originalIndex }) => (
                <IconButton
                  size="small"
                  title={readOnly ? 'Los proveedores no se pueden modificar' : 'Eliminar'}
                  onClick={() => handleRemove(originalIndex)}
                  disabled={readOnly || (validEntries.length <= 1 && value.length <= 1)}
                  sx={{ color: '#8B8DA8', borderRadius: 1.5, '&:hover': { color: '#dc2626', bgcolor: '#FEE2E2' } }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              ),
            },
          ]}
          rows={validEntries}
          getRowId={({ item, originalIndex }) => `${item.providerId}-${originalIndex}`}
          page={gridPage}
          pageSize={gridPageSize}
          totalCount={validEntries.length}
          onPageChange={setGridPage}
          onPageSizeChange={(size) => {
            setGridPageSize(size);
            setGridPage(1);
          }}
          loading={false}
          emptyMessage="Sin proveedores — agrega el primero abajo"
          minWidth={480}
        />

        {/* ── Fila de alta (oculta en modo solo lectura) ── */}
        {!readOnly && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 170px auto' },
            gap: 1.5,
            p: 1.5,
            borderTop: '1px solid #E5E7EB',
            bgcolor: '#FAFBFC',
            alignItems: 'flex-end',
          }}
        >
          <PagedAutocomplete
            label="Proveedor"
            valueId={draftProviderId}
            fetchPage={fetchProviderPage}
            fetchById={fetchProviderById}
            getOptionLabel={(provider) => `${provider.name} — ${provider.acronym}`}
            getOptionDisabled={(provider) => addedIds.has(provider.id)}
            onChange={handleDraftProviderChange}
            error={!!localError || !!itemError}
            helperText={localError ?? itemError ?? undefined}
            disabled={readOnly}
          />

          <Input
            label="Clave / Localizador"
            value={draftKey}
            onChange={handleDraftKeyChange}
            placeholder="Ej. VIVA-873"
            InputLabelProps={{ shrink: true }}
          />

          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={handleAdd}
            type="button"
            sx={{ height: 44, whiteSpace: 'nowrap' }}
          >
            Añadir
          </Button>
        </Box>
        )}
      </Box>

      {!readOnly && onRequestNewProvider && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
          <Button variant="text" onClick={onRequestNewProvider} type="button" sx={{ color: '#5BA9B3', fontWeight: 600 }}>
            + Nuevo proveedor rápido
          </Button>
        </Box>
      )}

      {error && (
        <FormHelperText error sx={{ mt: 1 }}>
          {error}
        </FormHelperText>
      )}
    </Box>
  );
}
