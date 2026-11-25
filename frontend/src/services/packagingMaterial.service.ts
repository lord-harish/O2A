import api from '@/services/api';
import type { PackagingMaterial, PaginatedResponse } from '@/types';

export const packagingMaterialService = {
  async getAll(params?: {
    search?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<PackagingMaterial>> {
    const res = await api.get<PaginatedResponse<PackagingMaterial>>('/packaging-materials', {
      params,
    });
    return res.data;
  },
  async getById(id: string): Promise<PackagingMaterial> {
    const res = await api.get<PackagingMaterial>(`/packaging-materials/${id}`);
    return res.data;
  },
  async create(data: Partial<PackagingMaterial>): Promise<PackagingMaterial> {
    const res = await api.post<PackagingMaterial>('/packaging-materials', data);
    return res.data;
  },
  async update(id: string, data: Partial<PackagingMaterial>): Promise<PackagingMaterial> {
    const res = await api.put<PackagingMaterial>(`/packaging-materials/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<PackagingMaterial> {
    const res = await api.patch<PackagingMaterial>(`/packaging-materials/${id}/status`, {
      is_active,
    });
    return res.data;
  },
};
