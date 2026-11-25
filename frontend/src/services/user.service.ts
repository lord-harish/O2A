import api from '@/services/api';
import type { PaginatedResponse, RoleOption, User } from '@/types';

export const userService = {
  async getRoles(): Promise<RoleOption[]> {
    const res = await api.get<RoleOption[]>('/users/roles');
    return res.data;
  },
  async getAll(params?: {
    search?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<User>> {
    const res = await api.get<PaginatedResponse<User>>('/users', { params });
    return res.data;
  },
  async getById(id: string): Promise<User> {
    const res = await api.get<User>(`/users/${id}`);
    return res.data;
  },
  async create(data: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    roles: string[];
  }): Promise<User> {
    const res = await api.post<User>('/users', data);
    return res.data;
  },
  async update(
    id: string,
    data: { name: string; phone?: string; roles?: string[] }
  ): Promise<User> {
    const res = await api.put<User>(`/users/${id}`, data);
    return res.data;
  },
  async updateStatus(id: string, is_active: boolean): Promise<User> {
    const res = await api.patch<User>(`/users/${id}/status`, { is_active });
    return res.data;
  },
};
