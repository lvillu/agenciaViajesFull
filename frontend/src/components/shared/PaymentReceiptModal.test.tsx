import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material';
import { PaymentReceiptModal } from './PaymentReceiptModal';
import type { Payment } from '@/types/payment';
import type { Sale } from '@/types/sale';

vi.mock('@/services/agencyInfoService', () => ({
  agencyInfoService: { getAgencyInfo: vi.fn().mockResolvedValue(null) },
}));

const theme = createTheme();

const payment: Payment = {
  id: 8,
  saleId: 7,
  folioNumber: 23,
  paymentType: 1,
  paymentDate: '2026-12-01',
  amount: 100,
  exchangeRate: 20,
  amountMXN: 2000,
};

const sale: Sale = {
  id: 7,
  clientId: 1,
  totalAmount: 1000,
  isDollar: true,
  active: true,
  travelDate: '2026-12-10',
  totalPaid: 100,
  remainingBalance: 900,
};

afterEach(() => cleanup());

describe('PaymentReceiptModal', () => {
  it('shows the recorded payment in USD and MXN while keeping totals in USD', async () => {
    render(
      <ThemeProvider theme={theme}>
        <PaymentReceiptModal open onClose={vi.fn()} payment={payment} sale={sale} />
      </ThemeProvider>
    );

    expect(await screen.findByText('$100.00 USD')).toBeInTheDocument();
    expect(screen.getByText('Equivalente: $2,000.00 MXN')).toBeInTheDocument();
    expect(screen.getByText('$1,000.00 USD')).toBeInTheDocument();
    expect(screen.getByText('$900.00 USD')).toBeInTheDocument();
  });
});
