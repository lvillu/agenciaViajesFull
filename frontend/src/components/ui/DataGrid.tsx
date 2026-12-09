'use client';

import React, { ReactNode, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  InputAdornment,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { PAGE_SIZE_OPTIONS } from '@/types/api';

export interface DataGridColumn<T> {
  id: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  stickyRight?: boolean;
  minWidth?: number;
  render: (row: T) => ReactNode;
}

interface DataGridSearchProps {
  searchTerm: string;
  onSearchChange: (searchTerm: string) => void;
  searchLabel?: string;
  searchPlaceholder?: string;
}

export function DataGridSearch({
  searchTerm,
  onSearchChange,
  searchLabel,
  searchPlaceholder = 'Buscar...',
}: DataGridSearchProps) {
  const [searchInput, setSearchInput] = useState(searchTerm);

  useEffect(() => {
    if (searchInput === searchTerm) return;

    const timer = window.setTimeout(() => onSearchChange(searchInput), 300);
    return () => window.clearTimeout(timer);
  }, [onSearchChange, searchInput, searchTerm]);

  return (
    <TextField
      fullWidth
      size="small"
      label={searchLabel}
      value={searchInput}
      placeholder={searchPlaceholder}
      onChange={(event) => setSearchInput(event.target.value)}
      sx={{ mb: 2 }}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon color="disabled" />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

interface DataGridProps<T> {
  columns: DataGridColumn<T>[];
  rows: T[];
  getRowId: (row: T) => React.Key;
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  loading: boolean;
  error?: string | null;
  emptyMessage: string;
  loadingMessage?: string;
  minWidth?: number;
  searchTerm?: string;
  onSearchChange?: (searchTerm: string) => void;
  searchLabel?: string;
  searchPlaceholder?: string;
}

export function DataGrid<T>({
  columns,
  rows,
  getRowId,
  page,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
  loading,
  error = null,
  emptyMessage,
  loadingMessage = 'Cargando...',
  minWidth,
  searchTerm = '',
  onSearchChange,
  searchLabel,
  searchPlaceholder = 'Buscar...',
}: DataGridProps<T>) {
  useEffect(() => {
    if (loading) return;
    const lastPage = Math.max(1, Math.ceil(totalCount / pageSize));
    if (page > lastPage) onPageChange(lastPage);
  }, [loading, onPageChange, page, pageSize, totalCount]);

  return (
    <Box>
      {onSearchChange && (
        <DataGridSearch
          searchTerm={searchTerm}
          onSearchChange={onSearchChange}
          searchLabel={searchLabel}
          searchPlaceholder={searchPlaceholder}
        />
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table sx={minWidth ? { minWidth } : undefined}>
          <TableHead>
            <TableRow sx={{ bgcolor: 'rgba(189, 191, 220, 0.15)' }}>
              {columns.map((column) => (
                <TableCell
                  key={column.id}
                  align={column.align}
                  sx={{
                    fontWeight: 700,
                    fontSize: '11px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.07em',
                    color: 'text.secondary',
                    py: 1.5,
                    borderBottom: '2px solid',
                    borderColor: 'divider',
                    ...(column.minWidth && { minWidth: column.minWidth }),
                    ...(column.stickyRight && {
                      position: 'sticky',
                      right: 0,
                      zIndex: 4,
                      bgcolor: '#f2f2f8',
                      boxShadow: '-4px 0 8px rgba(0, 0, 0, 0.06)',
                    }),
                  }}
                >
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              Array.from({ length: Math.min(pageSize, 5) }, (_, index) => (
                <TableRow key={`loading-${index}`}>
                  <TableCell colSpan={columns.length}>
                    <Skeleton variant="text" width={`${70 - index * 5}%`} />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 4 }}>
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={getRowId(row)}
                  hover
                  sx={{
                    bgcolor: 'background.paper',
                    '&:hover': { bgcolor: 'action.hover' },
                    '&.Mui-selected': { bgcolor: 'action.selected' },
                    '&.Mui-selected:hover': { bgcolor: 'action.selected' },
                  }}
                >
                  {columns.map((column) => (
                    <TableCell
                      key={column.id}
                      align={column.align}
                      sx={{
                        ...(column.minWidth && { minWidth: column.minWidth }),
                        ...(column.stickyRight && {
                          position: 'sticky',
                          right: 0,
                          zIndex: 4,
                          bgcolor: '#ffffff',
                          boxShadow: '-4px 0 8px rgba(0, 0, 0, 0.06)',
                          '.MuiTableRow-root:hover &': { bgcolor: '#f5f5f5' },
                          '.MuiTableRow-root.Mui-selected &': { bgcolor: '#e8eaf1' },
                          '.MuiTableRow-root.Mui-selected:hover &': { bgcolor: '#e8eaf1' },
                        }),
                      }}
                    >
                      {column.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={totalCount}
        page={page - 1}
        rowsPerPage={pageSize}
        rowsPerPageOptions={PAGE_SIZE_OPTIONS}
        onPageChange={(_, nextPage) => onPageChange(nextPage + 1)}
        onRowsPerPageChange={(event) => onPageSizeChange(Number(event.target.value))}
        labelRowsPerPage="Filas por página"
        labelDisplayedRows={({ from, to, count }) =>
          count === 0 ? '0–0 de 0' : `${from}–${to} de ${count}`
        }
        showFirstButton
        showLastButton
      />
      {loading && (
        <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          {loadingMessage}
        </Box>
      )}
    </Box>
  );
}
