import { describe, it, expect } from 'vitest';
import { getFirstPaymentId, getPaymentReceiptTypeLabel } from './paymentOrder';

describe('getFirstPaymentId', () => {
  it('devuelve null cuando no hay pagos', () => {
    expect(getFirstPaymentId([])).toBeNull();
  });

  it('elige el pago con la fecha más antigua', () => {
    const id = getFirstPaymentId([
      { id: 10, paymentDate: '2026-06-15' },
      { id: 8, paymentDate: '2026-05-01' },
      { id: 12, paymentDate: '2026-07-20' },
    ]);
    expect(id).toBe(8);
  });

  it('usa el id más bajo cuando las fechas empatan', () => {
    const id = getFirstPaymentId([
      { id: 30, paymentDate: '2026-05-01' },
      { id: 5, paymentDate: '2026-05-01' },
    ]);
    expect(id).toBe(5);
  });

  it('no muta el arreglo original', () => {
    const payments = [
      { id: 2, paymentDate: '2026-06-01' },
      { id: 1, paymentDate: '2026-05-01' },
    ];
    getFirstPaymentId(payments);
    expect(payments.map((p) => p.id)).toEqual([2, 1]);
  });
});

describe('getPaymentReceiptTypeLabel', () => {
  it('etiqueta el primer pago como ANTICIPO', () => {
    expect(getPaymentReceiptTypeLabel(true)).toBe('ANTICIPO');
  });

  it('etiqueta los pagos subsecuentes como PAGO', () => {
    expect(getPaymentReceiptTypeLabel(false)).toBe('PAGO');
  });
});
