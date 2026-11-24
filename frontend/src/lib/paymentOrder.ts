/**
 * paymentOrder helpers
 * Determina el primer pago de una reserva para etiquetar el comprobante:
 * solo el primer pago es "ANTICIPO"; los siguientes son "PAGO".
 */

export interface PaymentOrderItem {
  id: number;
  paymentDate: string;
}

/**
 * Devuelve el id del primer pago de la reserva.
 * Ordena por fecha de pago y, en caso de empate, por id (el más antiguo primero).
 */
export function getFirstPaymentId(payments: PaymentOrderItem[]): number | null {
  if (payments.length === 0) return null;

  return [...payments].sort((a, b) => {
    const dateA = new Date(a.paymentDate).getTime();
    const dateB = new Date(b.paymentDate).getTime();
    if (dateA !== dateB) return dateA - dateB;
    return a.id - b.id;
  })[0].id;
}

/**
 * Etiqueta del comprobante de pago.
 * Solo el primer pago de la reserva se muestra como ANTICIPO.
 */
export function getPaymentReceiptTypeLabel(isFirstPayment: boolean): 'ANTICIPO' | 'PAGO' {
  return isFirstPayment ? 'ANTICIPO' : 'PAGO';
}
