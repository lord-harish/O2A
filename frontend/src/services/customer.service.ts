import api from '@/services/api';
import type { Customer, CustomerSalesSummary, PaginatedResponse } from '@/types';

export const customerService = {
  async getAll(params?: {
    search?: string;
    type?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Customer>> {
    const res = await api.get<PaginatedResponse<Customer>>('/customers', { params });
    return res.data;
  },
  async getById(id: string): Promise<Customer> {
    const res = await api.get<Customer>(`/customers/${id}`);
    return res.data;
  },
  async create(data: Partial<Customer>): Promise<Customer> {
    const res = await api.post<Customer>('/customers', data);
    return res.data;
  },
  async update(id: string, data: Partial<Customer>): Promise<Customer> {
    const res = await api.put<Customer>(`/customers/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<Customer> {
    const res = await api.patch<Customer>(`/customers/${id}/status`, { is_active });
    return res.data;
  },
  async getSalesSummary(id: string): Promise<CustomerSalesSummary> {
    const res = await api.get<CustomerSalesSummary>(`/customers/${id}/sales`);
    return res.data;
  },
};
