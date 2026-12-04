'use client';

import React, { UIEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Autocomplete, CircularProgress, TextField } from '@mui/material';
import { DEFAULT_PAGE_SIZE, PageRequest, PagedResponse } from '@/types/api';

interface PagedAutocompleteProps<T extends { id: number }> {
  label: string;
  valueId: number;
  fetchPage: (request: PageRequest) => Promise<PagedResponse<T>>;
  fetchById: (id: number) => Promise<T>;
  getOptionLabel: (option: T) => string;
  getOptionDisabled?: (option: T) => boolean;
  onChange: (option: T | null) => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
}

export function PagedAutocomplete<T extends { id: number }>({
  label,
  valueId,
  fetchPage,
  fetchById,
  getOptionLabel,
  getOptionDisabled,
  onChange,
  error = false,
  helperText,
  disabled = false,
}: PagedAutocompleteProps<T>) {
  const [selected, setSelected] = useState<T | null>(null);
  const [options, setOptions] = useState<T[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const activeSearch = useRef(searchTerm);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(inputValue.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [inputValue]);

  useEffect(() => {
    activeSearch.current = searchTerm;
    let active = true;
    // The effect synchronizes loading state with an external request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError(null);

    fetchPage({ page: 1, pageSize: DEFAULT_PAGE_SIZE, searchTerm: searchTerm || undefined })
      .then((result) => {
        if (!active) return;
        setOptions(result.items);
        setPage(result.page);
        setTotalCount(result.totalCount);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Error al cargar opciones');
        setOptions([]);
        setTotalCount(0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchPage, searchTerm]);

  useEffect(() => {
    if (valueId <= 0) {
      // Clear a selection when the owning form resets its id.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelected(null);
      setInputValue('');
      return;
    }

    if (selected?.id === valueId) return;

    let active = true;
    fetchById(valueId)
      .then((option) => {
        if (active) {
          setSelected(option);
          setInputValue(getOptionLabel(option));
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Error al cargar la opción seleccionada');
        }
      });

    return () => {
      active = false;
    };
  }, [fetchById, getOptionLabel, selected?.id, valueId]);

  const loadNextPage = useCallback(async () => {
    if (loading || loadingMore || options.length >= totalCount) return;

    const requestedSearch = searchTerm;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const result = await fetchPage({
        page: nextPage,
        pageSize: DEFAULT_PAGE_SIZE,
        searchTerm: requestedSearch || undefined,
      });
      if (activeSearch.current !== requestedSearch) return;
      setOptions((current) => [...current, ...result.items]);
      setPage(result.page);
      setTotalCount(result.totalCount);
    } catch (err: unknown) {
      if (activeSearch.current === requestedSearch) {
        setLoadError(err instanceof Error ? err.message : 'Error al cargar más opciones');
      }
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, loading, loadingMore, options.length, page, searchTerm, totalCount]);

  const handleListScroll = (event: UIEvent<HTMLUListElement>) => {
    const list = event.currentTarget;
    if (list.scrollTop + list.clientHeight >= list.scrollHeight - 24) {
      void loadNextPage();
    }
  };

  const autocompleteOptions = selected && !options.some((option) => option.id === selected.id)
    ? [selected, ...options]
    : options;

  return (
    <Autocomplete<T>
      options={autocompleteOptions}
      value={selected}
      inputValue={inputValue}
      loading={loading || loadingMore}
      disabled={disabled}
      filterOptions={(available) => available}
      getOptionLabel={getOptionLabel}
      getOptionDisabled={getOptionDisabled}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      onInputChange={(_, value) => setInputValue(value)}
      onChange={(_, option) => {
        setSelected(option);
        setInputValue(option ? getOptionLabel(option) : '');
        onChange(option);
      }}
      slotProps={{ listbox: { onScroll: handleListScroll } }}
      noOptionsText={loadError || 'Sin resultados'}
      loadingText="Cargando..."
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={error || !!loadError}
          helperText={helperText ?? loadError}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: (
                <>
                  {(loading || loadingMore) && <CircularProgress color="inherit" size={18} />}
                  {params.slotProps.input.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  );
}
