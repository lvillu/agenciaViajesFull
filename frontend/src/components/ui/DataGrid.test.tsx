import { fireEvent, render, screen } from '@testing-library/react';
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
});
