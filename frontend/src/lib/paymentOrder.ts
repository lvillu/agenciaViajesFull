/**
 * paymentOrder helpers
 * Determina el primer pago de una reserva para etiquetar el comprobante:
 * solo el primer pago es "ANTICIPO"; los siguientes son "PAGO".
 */

export interface PaymentOrderItem {
  id: number;
  /** Folio consecutivo del recibo: refleja el orden real de emisión. */
  folioNumber?: number;
  paymentDate: string;
}

/**
 * Devuelve el id del primer pago de la reserva.
 *
 * Se ordena por folio (orden real de emisión) porque la fecha del anticipo
 * automático se guarda en UTC y puede caer en el día siguiente respecto a la
 * fecha capturada por el usuario; ordenar por fecha identificaría mal el
 * primer recibo. Si no hay folios, se usa la fecha y, en empate, el id.
 */
export function getFirstPaymentId(payments: PaymentOrderItem[]): number | null {
  if (payments.length === 0) return null;

  return [...payments].sort((a, b) => {
    const folioA = a.folioNumber ?? 0;
    const folioB = b.folioNumber ?? 0;
    if (folioA > 0 && folioB > 0 && folioA !== folioB) return folioA - folioB;

    const dateA = new Date(a.paymentDate).getTime();
    const dateB = new Date(b.paymentDate).getTime();
    if (!Number.isNaN(dateA) && !Number.isNaN(dateB) && dateA !== dateB) {
      return dateA - dateB;
    }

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
