import api from '@/services/api';
import type { AuditLog, DashboardStats, DocumentTrace, PaginatedResponse } from '@/types';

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
    user_id?: string;
    entity_id?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<AuditLog>> {
    const res = await api.get<PaginatedResponse<AuditLog>>('/audit-logs', { params });
    return res.data;
  },
  async getTrace(entity_type: string, entity_id: string): Promise<DocumentTrace> {
    const res = await api.get<DocumentTrace>(`/audit-logs/trace/${entity_type}/${entity_id}`);
    return res.data;
  },
};
