/**
 * Dashboard Service
 * Servicios para obtener datos del panel de control
 */

import { apiClient } from './apiClient';
import { DASHBOARD_ENDPOINTS } from '@/lib/constants';
import { DashboardCardsResponse, DashboardSaleItem, ChartDataResponse } from '@/types/dashboard';
import { PageRequest, PagedResponse } from '@/types/api';

interface DashboardApiResponse<T> {
  data: T;
  isSuccess: boolean;
  message?: string;
}

export const dashboardService = {
  async getCards(): Promise<DashboardCardsResponse> {
    const response = await apiClient.get<DashboardApiResponse<DashboardCardsResponse>>(
      DASHBOARD_ENDPOINTS.CARDS
    );
    if (!response.data.isSuccess) {
      throw new Error(response.data.message || 'Error al cargar datos del dashboard');
    }
    return response.data.data;
  },

  async getPendingSettlementSales(request: PageRequest): Promise<PagedResponse<DashboardSaleItem>> {
    const response = await apiClient.get<DashboardApiResponse<PagedResponse<DashboardSaleItem>>>(
      DASHBOARD_ENDPOINTS.PENDING_SETTLEMENTS,
      { params: request }
    );
    if (!response.data.isSuccess) {
      throw new Error(response.data.message || 'Error al cargar reservas por liquidar');
    }
    return response.data.data;
  },

  async getNearCancellationSales(request: PageRequest): Promise<PagedResponse<DashboardSaleItem>> {
    const response = await apiClient.get<DashboardApiResponse<PagedResponse<DashboardSaleItem>>>(
      DASHBOARD_ENDPOINTS.NEAR_CANCELLATION,
      { params: request }
    );
    if (!response.data.isSuccess) {
      throw new Error(response.data.message || 'Error al cargar reservas próximas a cancelarse');
    }
    return response.data.data;
  },

  async getMonthlySalesChart(): Promise<ChartDataResponse> {
    const response = await apiClient.get<DashboardApiResponse<ChartDataResponse>>(
      DASHBOARD_ENDPOINTS.CHART_MONTHLY_SALES
    );
    if (!response.data.isSuccess) {
      throw new Error(response.data.message || 'Error al cargar gráfica de ventas');
    }
    return response.data.data;
  },

  async getSalesByProviderChart(): Promise<ChartDataResponse> {
    const response = await apiClient.get<DashboardApiResponse<ChartDataResponse>>(
      DASHBOARD_ENDPOINTS.CHART_SALES_BY_PROVIDER
    );
    if (!response.data.isSuccess) {
      throw new Error(response.data.message || 'Error al cargar gráfica por proveedor');
    }
    return response.data.data;
  },

  async getMonthlyProfitsChart(): Promise<ChartDataResponse> {
    const response = await apiClient.get<DashboardApiResponse<ChartDataResponse>>(
      DASHBOARD_ENDPOINTS.CHART_MONTHLY_PROFITS
    );
    if (!response.data.isSuccess) {
      throw new Error(response.data.message || 'Error al cargar gráfica de ganancias');
    }
    return response.data.data;
  },
};
