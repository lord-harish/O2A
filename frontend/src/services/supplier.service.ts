import api from '@/services/api';
import type { PaginatedResponse, Supplier } from '@/types';

export const supplierService = {
  async getAll(params?: {
    search?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Supplier>> {
    const res = await api.get<PaginatedResponse<Supplier>>('/suppliers', { params });
    return res.data;
  },
  async getById(id: string): Promise<Supplier> {
    const res = await api.get<Supplier>(`/suppliers/${id}`);
    return res.data;
  },
  async create(data: Partial<Supplier>): Promise<Supplier> {
    const res = await api.post<Supplier>('/suppliers', data);
    return res.data;
  },
  async update(id: string, data: Partial<Supplier>): Promise<Supplier> {
    const res = await api.put<Supplier>(`/suppliers/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<Supplier> {
    const res = await api.patch<Supplier>(`/suppliers/${id}/status`, { is_active });
    return res.data;
  },
};
