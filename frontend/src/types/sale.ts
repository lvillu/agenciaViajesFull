import { z } from 'zod';
import { blankToUndefined } from '@/lib/optionalNumber';

/**
 * Sale Types
 * Basado en Sale.cs del backend
 */

export interface SaleProviderItem {
  id?: number;
  providerId: number;
  providerName?: string;
  providerAcronym?: string;
  reservationNumber?: string;
}

export type SaleDisplayStatus =
  | 'Pendiente'
  | 'Pago Parcial'
  | 'Liquidado'
  | 'Cancelada'
  | 'Por Cancelar';

export interface SaleListFilters {
  travelDateFrom?: string;
  travelDateTo?: string;
  providerId?: number;
  status?: SaleDisplayStatus;
}

export interface Sale {
  id: number;
  clientId: number;
  providerId?: number;
  reservationNumber?: string;
  description?: string;
  totalAmount: number;
  isDollar: boolean;
  profitPercentage?: number;
  commissionableAmount?: number; // Solo si hay desglose; el resto es no comisionable
  nonCommissionableAmount?: number; // Calculado por el backend
  exchangeRate?: number; // Tipo de cambio (solo si isDollar es true)
  requiredDeposit?: number;
  finalPaymentDueDate?: string; // ISO date string (YYYY-MM-DD)
  travelDate: string; // ISO date string (YYYY-MM-DD)
  returnDate?: string; // ISO date string (YYYY-MM-DD)
  status?: string;
  displayStatus?: SaleDisplayStatus;
  active: boolean;
  totalPaid?: number; // Calculado por el backend
  remainingBalance?: number; // Calculado por el backend
  createdAt?: string;
  modifiedAt?: string;
  
  // Nombres enviados por el backend (strings simples)
  clientName?: string; // Nombre completo del cliente
  providerName?: string; // Nombre del proveedor
  providers?: SaleProviderItem[];
  
  // Navigation properties (cuando se incluyen en la respuesta)
  client?: {
    id: number;
    name: string;
    lastName: string;
  };
  provider?: {
    id: number;
    name: string;
    acronym: string;
  };
  payments?: Payment[];
}

export interface Payment {
  id: number;
  saleId: number;
  paymentDate: string; // ISO date string (YYYY-MM-DD)
  amount: number;
  exchangeRate?: number;
  amountMXN?: number;
  notes?: string;
  createdAt?: string;
  modifiedAt?: string;
}

export interface CreateSaleRequest {
  clientId: number;
  providers: SaleProviderItem[];
  description?: string;
  totalAmount: number;
  isDollar: boolean;
  profitPercentage?: number;
  commissionableAmount?: number;
  exchangeRate?: number; // Tipo de cambio (solo si isDollar es true)
  requiredDeposit?: number;
  finalPaymentDueDate?: string; // ISO date string (YYYY-MM-DD)
  travelDate: string; // ISO date string (YYYY-MM-DD)
  returnDate?: string; // ISO date string (YYYY-MM-DD)
  status?: string;
}

export interface UpdateSaleRequest {
  clientId: number;
  providers: SaleProviderItem[];
  description?: string;
  totalAmount: number;
  isDollar: boolean;
  profitPercentage?: number;
  commissionableAmount?: number;
  exchangeRate?: number; // Tipo de cambio (solo si isDollar es true)
  requiredDeposit?: number;
  finalPaymentDueDate?: string; // ISO date string (YYYY-MM-DD)
  travelDate: string; // ISO date string (YYYY-MM-DD)
  returnDate?: string; // ISO date string (YYYY-MM-DD)
  status?: string;
  active: boolean;
}

/**
 * Campo numérico opcional tolerante a inputs sin capturar.
 * Normaliza vacío / null / NaN a `undefined` antes de validar, de modo que
 * `.optional()` realmente lo ignore en lugar de fallar con
 * "Invalid input: expected number, received NaN".
 */
const optionalNumber = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema.optional());

// Esquema de validación para crear venta
export const CreateSaleSchema = z.object({
  clientId: z.coerce.number().min(1, 'Debe seleccionar un cliente'),
  providers: z.array(
    z.object({
      providerId: z.coerce.number().min(1, 'El proveedor es inválido'),
      reservationNumber: z.string().optional(),
    })
  ).min(1, 'Debe agregar al menos un proveedor'),
  description: z.string().optional(),
  totalAmount: z.coerce.number().min(0.01, 'El monto total debe ser mayor a 0'),
  isDollar: z.boolean(),
  profitPercentage: optionalNumber(
    z.coerce.number().min(0, 'El porcentaje debe ser mayor o igual a 0').max(100, 'El porcentaje no puede superar 100'),
  ),
  exchangeRate: optionalNumber(z.coerce.number().min(0.01, 'El tipo de cambio debe ser mayor a 0')),
  requiredDeposit: optionalNumber(z.coerce.number().min(0)),
  finalPaymentDueDate: z.string().optional(),
  travelDate: z.string().min(1, 'La fecha de viaje es requerida'),
  returnDate: z.string().optional(),
  status: z.string().optional(),
  splitCommission: z.boolean().optional(),
  commissionableAmount: optionalNumber(
    z.coerce.number().min(0, 'El monto comisionable no puede ser negativo'),
  ),
}).refine((data) => {
  return !data.splitCommission || (data.commissionableAmount !== undefined && data.commissionableAmount <= data.totalAmount);
}, {
  message: 'El monto comisionable es requerido y no puede superar el total',
  path: ['commissionableAmount'],
}).refine((data) => {
  // Validar que la fecha de retorno no sea menor a la fecha de viaje
  if (data.returnDate && data.travelDate) {
    return new Date(data.returnDate) >= new Date(data.travelDate);
  }
  return true;
}, {
  message: 'La fecha de retorno no puede ser menor a la fecha de viaje',
  path: ['returnDate'],
}).refine((data) => {
  // Validar que la fecha de liquidación no sea mayor a la fecha de viaje
  if (data.finalPaymentDueDate && data.travelDate) {
    return new Date(data.finalPaymentDueDate) <= new Date(data.travelDate);
  }
  return true;
}, {
  message: 'La fecha de liquidación no puede ser mayor a la fecha de viaje',
  path: ['finalPaymentDueDate'],
}).refine((data) => {
  // Validar que si es en dólares, el tipo de cambio sea requerido
  if (data.isDollar && !data.exchangeRate) {
    return false;
  }
  return true;
}, {
  message: 'El tipo de cambio es requerido para reservas en dólares',
  path: ['exchangeRate'],
});

// Esquema de validación para actualizar venta
export const UpdateSaleSchema = z.object({
  clientId: z.coerce.number().min(1, 'Debe seleccionar un cliente'),
  providers: z.array(
    z.object({
      providerId: z.coerce.number().min(1, 'El proveedor es inválido'),
      reservationNumber: z.string().optional(),
    })
  ).min(1, 'Debe agregar al menos un proveedor'),
  description: z.string().optional(),
  totalAmount: z.coerce.number().min(0.01, 'El monto total debe ser mayor a 0'),
  isDollar: z.boolean(),
  profitPercentage: optionalNumber(
    z.coerce.number().min(0, 'El porcentaje debe ser mayor o igual a 0').max(100, 'El porcentaje no puede superar 100'),
  ),
  exchangeRate: optionalNumber(z.coerce.number().min(0.01, 'El tipo de cambio debe ser mayor a 0')),
  requiredDeposit: optionalNumber(z.coerce.number().min(0)),
  finalPaymentDueDate: z.string().optional(),
  travelDate: z.string().min(1, 'La fecha de viaje es requerida'),
  returnDate: z.string().optional(),
  status: z.string().optional(),
  active: z.boolean(),
  splitCommission: z.boolean().optional(),
  commissionableAmount: optionalNumber(
    z.coerce.number().min(0, 'El monto comisionable no puede ser negativo'),
  ),
}).refine((data) => {
  return !data.splitCommission || (data.commissionableAmount !== undefined && data.commissionableAmount <= data.totalAmount);
}, {
  message: 'El monto comisionable es requerido y no puede superar el total',
  path: ['commissionableAmount'],
}).refine((data) => {
  // Validar que la fecha de retorno no sea menor a la fecha de viaje
  if (data.returnDate && data.travelDate) {
    return new Date(data.returnDate) >= new Date(data.travelDate);
  }
  return true;
}, {
  message: 'La fecha de retorno no puede ser menor a la fecha de viaje',
  path: ['returnDate'],
}).refine((data) => {
  // Validar que la fecha de liquidación no sea mayor a la fecha de viaje
  if (data.finalPaymentDueDate && data.travelDate) {
    return new Date(data.finalPaymentDueDate) <= new Date(data.travelDate);
  }
  return true;
}, {
  message: 'La fecha de liquidación no puede ser mayor a la fecha de viaje',
  path: ['finalPaymentDueDate'],
}).refine((data) => {
  // Validar que si es en dólares, el tipo de cambio sea requerido
  if (data.isDollar && !data.exchangeRate) {
    return false;
  }
  return true;
}, {
  message: 'El tipo de cambio es requerido para reservas en dólares',
  path: ['exchangeRate'],
});

export type CreateSaleFormData = z.infer<typeof CreateSaleSchema>;
export type UpdateSaleFormData = z.infer<typeof UpdateSaleSchema>;

// Información extendida de venta (con totales calculados)
export interface SaleWithTotals extends Sale {
  totalPaid: number; // Total pagado
  balance: number; // Saldo pendiente
  isOverdue: boolean; // Si pasó la fecha de liquidación
  requiresFullPayment: boolean; // Si requiere pago total
  profitAmount?: number; // Monto de ganancia calculado por el backend
}
