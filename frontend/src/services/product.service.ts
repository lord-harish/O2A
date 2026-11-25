import api from '@/services/api';
import type { PaginatedResponse, Product, ProductPrice } from '@/types';

export const productService = {
  async getAll(params?: {
    search?: string;
    category?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Product>> {
    const res = await api.get<PaginatedResponse<Product>>('/products', { params });
    return res.data;
  },
  async getById(id: string): Promise<Product> {
    const res = await api.get<Product>(`/products/${id}`);
    return res.data;
  },
  async create(data: Partial<Product>): Promise<Product> {
    const res = await api.post<Product>('/products', data);
    return res.data;
  },
  async update(id: string, data: Partial<Product>): Promise<Product> {
    const res = await api.put<Product>(`/products/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<Product> {
    const res = await api.patch<Product>(`/products/${id}/status`, { is_active });
    return res.data;
  },
  async getPrices(id: string): Promise<ProductPrice[]> {
    const res = await api.get<ProductPrice[]>(`/products/${id}/prices`);
    return res.data;
  },
};
