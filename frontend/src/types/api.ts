/**
 * API Response Types
 * Estructura genérica de respuestas del backend
 */

export interface ApiResponse<T> {
  data: T;
  status: 'Completed' | 'Failure';
  message: string;
  isSuccess: boolean;
}

export interface PageRequest {
  page?: number;
  pageSize?: number;
  searchTerm?: string;
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
