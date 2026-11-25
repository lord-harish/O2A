import api from '@/services/api';
import type {
  AuditSummaryReport,
  CreditNote,
  CustomerStatement,
  MonthEndReport,
  OwnerDashboard,
  PaginatedResponse,
  Payment,
  ReceivableAgeingReport,
  ReceivableSummary,
  SystemReconciliationReport,
} from '@/types';

export const paymentService = {
  async getAll(params?: {
    customer_id?: string;
    status?: string;
    payment_method?: string;
    unallocated_only?: boolean;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Payment>> {
    const res = await api.get<PaginatedResponse<Payment>>('/payments', { params });
    return res.data;
  },
  async getUnallocated(customer_id?: string): Promise<{ items: Payment[]; total: number }> {
    const res = await api.get<{ items: Payment[]; total: number }>('/payments/unallocated', {
      params: customer_id ? { customer_id } : undefined,
    });
    return res.data;
  },
  async getById(id: string): Promise<Payment> {
    const res = await api.get<Payment>(`/payments/${id}`);
    return res.data;
  },
  async create(payload: {
    customer_id: string;
    payment_date?: string;
    amount: number;
    payment_method: string;
    reference_number?: string;
    bank_cash_account?: string;
    notes?: string;
    post_immediately: boolean;
    allocations: { invoice_id: string; allocated_amount: number }[];
  }): Promise<Payment> {
    const res = await api.post<Payment>('/payments', payload);
    return res.data;
  },
  async post(id: string): Promise<Payment> {
    const res = await api.post<Payment>(`/payments/${id}/post`);
    return res.data;
  },
  async allocate(id: string, allocations: { invoice_id: string; allocated_amount: number }[]): Promise<Payment> {
    const res = await api.post<Payment>(`/payments/${id}/allocate`, { allocations });
    return res.data;
  },
  async cancel(id: string, reason: string): Promise<Payment> {
    const res = await api.post<Payment>(`/payments/${id}/cancel`, { reason });
    return res.data;
  },
};

export const receivableService = {
  async getSummary(params?: { customer_id?: string; as_of_date?: string }): Promise<ReceivableSummary> {
    const res = await api.get<ReceivableSummary>('/receivables', { params });
    return res.data;
  },
  async getAgeing(params?: { customer_id?: string; as_of_date?: string }): Promise<ReceivableAgeingReport> {
    const res = await api.get<ReceivableAgeingReport>('/receivables/ageing', { params });
    return res.data;
  },
  async getStatement(customer_id: string, params?: { date_from?: string; date_to?: string }): Promise<CustomerStatement> {
    const res = await api.get<CustomerStatement>(`/receivables/customers/${customer_id}/statement`, { params });
    return res.data;
  },
};

export const creditNoteService = {
  async getAll(params?: { invoice_id?: string; status?: string }): Promise<PaginatedResponse<CreditNote>> {
    const res = await api.get<PaginatedResponse<CreditNote>>('/credit-notes', { params });
    return res.data;
  },
  async create(payload: {
    invoice_id: string;
    credit_type: 'FINANCIAL' | 'SALES_RETURN';
    reason: string;
    taxable_amount?: number;
    restock_items: boolean;
    post_immediately: boolean;
  }): Promise<CreditNote> {
    const res = await api.post<CreditNote>('/credit-notes', payload);
    return res.data;
  },
  async post(id: string): Promise<CreditNote> {
    const res = await api.post<CreditNote>(`/credit-notes/${id}/post`);
    return res.data;
  },
};

export const reconciliationService = {
  async getSystemCheck(): Promise<SystemReconciliationReport> {
    const res = await api.get<SystemReconciliationReport>('/reconciliation');
    return res.data;
  },
  async getMonthEnd(year: number, month: number, record_audit = false): Promise<MonthEndReport> {
    const res = await api.get<MonthEndReport>('/reconciliation/month-end', {
      params: { year, month, record_audit },
    });
    return res.data;
  },
};

export const ownerDashboardService = {
  async getOwner(): Promise<OwnerDashboard> {
    const res = await api.get<OwnerDashboard>('/dashboard/owner');
    return res.data;
  },
};

export const financeReportService = {
  async getSalesRegister(params?: Record<string, unknown>) {
    const res = await api.get<{ items: Record<string, unknown>[]; summary: Record<string, number> }>('/reports/sales', { params });
    return res.data;
  },
  async getCustomerSales(params?: Record<string, unknown>) {
    const res = await api.get<{ items: Record<string, unknown>[] }>('/reports/sales/customer', { params });
    return res.data.items;
  },
  async getProductSales(params?: Record<string, unknown>) {
    const res = await api.get<{ items: Record<string, unknown>[] }>('/reports/sales/product', { params });
    return res.data.items;
  },
  async getGstOutward(params?: Record<string, unknown>) {
    const res = await api.get<{
      disclaimer: string;
      items: Record<string, unknown>[];
      summary: Record<string, number>;
      by_rate: Record<string, unknown>[];
      by_place_of_supply: Record<string, unknown>[];
      by_classification: Record<string, unknown>[];
    }>('/reports/gst/outward', { params });
    return res.data;
  },
  async getPurchasesRegister(params?: Record<string, unknown>) {
    const res = await api.get<{ items: Record<string, unknown>[]; summary: Record<string, number> }>('/reports/purchases', { params });
    return res.data;
  },
  async getPaymentsReport(params?: Record<string, unknown>) {
    const res = await api.get<{ items: Record<string, unknown>[]; summary: Record<string, number> }>('/reports/payments', { params });
    return res.data;
  },
  async getAuditSummary(year: number, month: number): Promise<AuditSummaryReport> {
    const res = await api.get<AuditSummaryReport>('/reports/audit-summary', { params: { year, month } });
    return res.data;
  },
  async downloadReport(path: string, format: 'csv' | 'xlsx' | 'pdf', filenameBase: string, params?: Record<string, unknown>) {
    const res = await api.get(`/reports/${path}`, {
      params: { ...params, export: format },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenameBase}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  async downloadAuditPackageZip(year: number, month: number) {
    const res = await api.get('/reports/audit-package', {
      params: { year, month },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `O2A_Audit_Package_${year}_${String(month).padStart(2, '0')}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
