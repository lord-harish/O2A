import api from '@/services/api';
import type { AuditLog, DashboardStats, PaginatedResponse } from '@/types';

export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    const res = await api.get<DashboardStats>('/dashboard/stats');
    return res.data;
  },
};

export const auditLogService = {
  async getAll(params?: {
    entity_type?: string;
    action?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AuditLog>> {
    const res = await api.get<PaginatedResponse<AuditLog>>('/audit-logs', { params });
    return res.data;
  },
};
