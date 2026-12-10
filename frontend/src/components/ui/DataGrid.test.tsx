import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataGrid, DataGridColumn } from './DataGrid';

interface Row {
  id: number;
  name: string;
}

const columns: DataGridColumn<Row>[] = [
  { id: 'name', label: 'Nombre', render: (row) => row.name },
];

describe('DataGrid', () => {
  it('renders the current rows and reports the next page', () => {
    const onPageChange = vi.fn();

    render(
      <DataGrid<Row>
        columns={columns}
        rows={[{ id: 1, name: 'Reserva 1' }]}
        getRowId={(row) => row.id}
        page={1}
        pageSize={10}
        totalCount={30}
        onPageChange={onPageChange}
        onPageSizeChange={vi.fn()}
        loading={false}
        emptyMessage="Sin resultados"
      />
    );

    expect(screen.getByText('Reserva 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('keeps a marked column fixed to the right while other columns scroll', () => {
    const { container } = render(
      <DataGrid<Row>
        columns={[
          { id: 'name', label: 'Nombre', render: (row) => row.name },
          { id: 'actions', label: 'Acciones', stickyRight: true, minWidth: 200, render: () => 'Ver' },
        ]}
        rows={[{ id: 1, name: 'Reserva 1' }]}
        getRowId={(row) => row.id}
        page={1}
        pageSize={10}
        totalCount={1}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        loading={false}
        emptyMessage="Sin resultados"
      />
    );

    const grid = within(container);
    expect(grid.getByRole('columnheader', { name: 'Acciones' })).toHaveStyle({
      position: 'sticky',
      right: '0px',
      minWidth: '200px',
    });
    expect(grid.getByRole('cell', { name: 'Ver' })).toHaveStyle({
      position: 'sticky',
      right: '0px',
      backgroundColor: 'rgb(255, 255, 255)',
    });
    expect(grid.getByRole('columnheader', { name: 'Nombre' })).not.toHaveStyle({
      position: 'sticky',
    });
  });

  it('renders the configured search label and placeholder', () => {
    render(
      <DataGrid<Row>
        columns={columns}
        rows={[]}
        getRowId={(row) => row.id}
        page={1}
        pageSize={10}
        totalCount={0}
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
        loading={false}
        emptyMessage="Sin resultados"
        searchTerm=""
        onSearchChange={vi.fn()}
        searchLabel="Buscar proveedores"
        searchPlaceholder="Buscar por nombre o acrónimo..."
      />
    );

    expect(screen.getByLabelText('Buscar proveedores')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Buscar por nombre o acrónimo...')).toBeInTheDocument();
  });
});
