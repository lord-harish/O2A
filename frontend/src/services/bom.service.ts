import api from '@/services/api';
import type { BOM, PaginatedResponse } from '@/types';

export interface BOMPayload {
  bom_code?: string;
  product_id?: string;
  batch_size: number;
  batch_unit: string;
  expected_output: number;
  output_unit: string;
  items: {
    material_type: 'RAW_MATERIAL' | 'PACKAGING';
    material_id: string;
    quantity: number;
    unit: string;
  }[];
}

export const bomService = {
  async getAll(params?: {
    search?: string;
    product_id?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<BOM>> {
    const res = await api.get<PaginatedResponse<BOM>>('/boms', { params });
    return res.data;
  },
  async getById(id: string): Promise<BOM> {
    const res = await api.get<BOM>(`/boms/${id}`);
    return res.data;
  },
  async create(data: BOMPayload): Promise<BOM> {
    const res = await api.post<BOM>('/boms', data);
    return res.data;
  },
  async update(id: string, data: BOMPayload): Promise<BOM> {
    const res = await api.put<BOM>(`/boms/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<BOM> {
    const res = await api.patch<BOM>(`/boms/${id}/status`, { is_active });
    return res.data;
  },
  async createVersion(id: string): Promise<BOM> {
    const res = await api.post<BOM>(`/boms/${id}/version`);
    return res.data;
  },
};
