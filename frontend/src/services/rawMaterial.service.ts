import api from '@/services/api';
import type { PaginatedResponse, RawMaterial } from '@/types';

export const rawMaterialService = {
  async getAll(params?: {
    search?: string;
    category?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<RawMaterial>> {
    const res = await api.get<PaginatedResponse<RawMaterial>>('/raw-materials', { params });
    return res.data;
  },
  async getById(id: string): Promise<RawMaterial> {
    const res = await api.get<RawMaterial>(`/raw-materials/${id}`);
    return res.data;
  },
  async create(data: Partial<RawMaterial>): Promise<RawMaterial> {
    const res = await api.post<RawMaterial>('/raw-materials', data);
    return res.data;
  },
  async update(id: string, data: Partial<RawMaterial>): Promise<RawMaterial> {
    const res = await api.put<RawMaterial>(`/raw-materials/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<RawMaterial> {
    const res = await api.patch<RawMaterial>(`/raw-materials/${id}/status`, { is_active });
    return res.data;
  },
};
