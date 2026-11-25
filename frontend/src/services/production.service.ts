import api from '@/services/api';
import type {
  InventoryBalance,
  PaginatedResponse,
  ProductionRun,
  Purchase,
  StockLedgerRow,
  StockReconciliationItem,
  StockReportRow,
} from '@/types';

export interface PurchasePayload {
  supplier_id: string;
  purchase_date?: string;
  notes?: string;
  post_immediately?: boolean;
  items: {
    material_type: 'RAW_MATERIAL' | 'PACKAGING';
    material_id: string;
    quantity: number;
    unit: string;
    unit_price: number;
    tax_rate?: number;
    batch_number?: string;
  }[];
}

export interface ProductionRunPayload {
  product_id: string;
  bom_id: string;
  production_date?: string;
  batch_count: number;
  actual_good_output: number;
  wastage_output: number;
  notes?: string;
  labour_cost: number;
  gas_cost: number;
  power_cost: number;
  other_overhead: number;
  consumptions: {
    material_type: 'RAW_MATERIAL' | 'PACKAGING';
    material_id: string;
    actual_quantity: number;
    damaged_quantity: number;
    unit: string;
    wastage_reason?: string;
  }[];
}

export const purchaseService = {
  async getAll(params?: { status?: string; supplier_id?: string; page?: number; page_size?: number }): Promise<PaginatedResponse<Purchase>> {
    const res = await api.get<PaginatedResponse<Purchase>>('/purchases', { params });
    return res.data;
  },
  async getById(id: string): Promise<Purchase> {
    const res = await api.get<Purchase>(`/purchases/${id}`);
    return res.data;
  },
  async create(data: PurchasePayload): Promise<Purchase> {
    const res = await api.post<Purchase>('/purchases', data);
    return res.data;
  },
  async post(id: string): Promise<Purchase> {
    const res = await api.post<Purchase>(`/purchases/${id}/post`);
    return res.data;
  },
  async cancel(id: string, reason: string): Promise<Purchase> {
    const res = await api.post<Purchase>(`/purchases/${id}/cancel`, { reason });
    return res.data;
  },
};

export const productionService = {
  async getAll(params?: { product_id?: string; status?: string; page?: number; page_size?: number }): Promise<PaginatedResponse<ProductionRun>> {
    const res = await api.get<PaginatedResponse<ProductionRun>>('/production-runs', { params });
    return res.data;
  },
  async getById(id: string): Promise<ProductionRun> {
    const res = await api.get<ProductionRun>(`/production-runs/${id}`);
    return res.data;
  },
  async create(data: ProductionRunPayload): Promise<ProductionRun> {
    const res = await api.post<ProductionRun>('/production-runs', data);
    return res.data;
  },
  async update(id: string, data: Partial<ProductionRunPayload>): Promise<ProductionRun> {
    const res = await api.put<ProductionRun>(`/production-runs/${id}`, data);
    return res.data;
  },
  async post(id: string): Promise<ProductionRun> {
    const res = await api.post<ProductionRun>(`/production-runs/${id}/post`);
    return res.data;
  },
  async cancel(id: string, reason: string): Promise<ProductionRun> {
    const res = await api.post<ProductionRun>(`/production-runs/${id}/cancel`, { reason });
    return res.data;
  },
};

export const inventoryService = {
  async getBalances(item_type?: string): Promise<InventoryBalance[]> {
    const res = await api.get<InventoryBalance[]>('/inventory/balances', {
      params: item_type ? { item_type } : undefined,
    });
    return res.data;
  },
  async getLedger(params?: {
    item_id?: string;
    item_type?: string;
    movement_type?: string;
    date_from?: string;
    date_to?: string;
  }): Promise<StockLedgerRow[]> {
    const res = await api.get<StockLedgerRow[]>('/inventory/ledger', { params });
    return res.data;
  },
  async reconcile(): Promise<StockReconciliationItem[]> {
    const res = await api.get<StockReconciliationItem[]>('/inventory/reconciliation');
    return res.data;
  },
  async getStockReport(params?: { item_type?: string; date_from?: string; date_to?: string }): Promise<StockReportRow[]> {
    const res = await api.get<StockReportRow[]>('/inventory/stock-report', { params });
    return res.data;
  },
};

export const reportService = {
  async getProductionReport(params?: { product_id?: string; status?: string; date_from?: string; date_to?: string }) {
    const res = await api.get<{ items: Record<string, unknown>[] }>('/reports/production', { params });
    return res.data.items;
  },
  async getVarianceReport(params?: { product_id?: string; flagged_only?: boolean; date_from?: string; date_to?: string }) {
    const res = await api.get<{ items: Record<string, unknown>[] }>('/reports/variance', { params });
    return res.data.items;
  },
  async getCostReport(params?: { product_id?: string; date_from?: string; date_to?: string }) {
    const res = await api.get<{ items: Record<string, unknown>[] }>('/reports/cost', { params });
    return res.data.items;
  },
  async getStockReport(params?: { item_type?: string; date_from?: string; date_to?: string }) {
    const res = await api.get<{ items: StockReportRow[] }>('/reports/stock', { params });
    return res.data.items;
  },
  async downloadExport(reportType: 'production' | 'variance' | 'cost' | 'stock', format: 'csv' | 'pdf', params?: Record<string, unknown>) {
    const res = await api.get(`/reports/${reportType}`, {
      params: { ...params, export: format },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType}-report.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
