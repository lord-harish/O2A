import api, { API_BASE_URL } from '@/services/api';
import type {
  CompanySettings,
  Dispatch,
  FinishedGoodStockSummary,
  Invoice,
  OrderStockCheckResponse,
  PaginatedResponse,
  SalesOrder,
  StockMovement,
} from '@/types';

export interface SalesOrderPayload {
  customer_id: string;
  order_date?: string;
  notes?: string;
  submit?: boolean;
  items: {
    product_id: string;
    quantity: number;
    unit_price?: number;
    discount?: number;
  }[];
}

export const orderService = {
  async getAll(params?: {
    search?: string;
    status?: string;
    customer_id?: string;
    salesman_id?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<SalesOrder>> {
    const res = await api.get<PaginatedResponse<SalesOrder>>('/orders', { params });
    return res.data;
  },
  async getById(id: string): Promise<SalesOrder> {
    const res = await api.get<SalesOrder>(`/orders/${id}`);
    return res.data;
  },
  async create(data: SalesOrderPayload): Promise<SalesOrder> {
    const res = await api.post<SalesOrder>('/orders', data);
    return res.data;
  },
  async update(
    id: string,
    data: {
      notes?: string;
      edit_reason?: string;
      items: { product_id: string; quantity: number; unit_price?: number; discount?: number }[];
    }
  ): Promise<SalesOrder> {
    const res = await api.put<SalesOrder>(`/orders/${id}`, data);
    return res.data;
  },
  async submit(id: string): Promise<SalesOrder> {
    const res = await api.post<SalesOrder>(`/orders/${id}/submit`);
    return res.data;
  },
  async stockCheck(id: string): Promise<OrderStockCheckResponse> {
    const res = await api.get<OrderStockCheckResponse>(`/orders/${id}/stock-check`);
    return res.data;
  },
  async approve(id: string): Promise<SalesOrder> {
    const res = await api.post<SalesOrder>(`/orders/${id}/approve`);
    return res.data;
  },
  async reject(id: string, reason: string): Promise<SalesOrder> {
    const res = await api.post<SalesOrder>(`/orders/${id}/reject`, { reason });
    return res.data;
  },
};

export const invoiceService = {
  async getAll(params?: {
    search?: string;
    status?: string;
    customer_id?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Invoice>> {
    const res = await api.get<PaginatedResponse<Invoice>>('/invoices', { params });
    return res.data;
  },
  async getById(id: string): Promise<Invoice> {
    const res = await api.get<Invoice>(`/invoices/${id}`);
    return res.data;
  },
  async create(sales_order_id: string, invoice_date?: string): Promise<Invoice> {
    const res = await api.post<Invoice>('/invoices', { sales_order_id, invoice_date });
    return res.data;
  },
  async cancel(id: string, reason: string): Promise<Invoice> {
    const res = await api.post<Invoice>(`/invoices/${id}/cancel`, { reason });
    return res.data;
  },
  async downloadPdf(id: string): Promise<Blob> {
    const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    return res.data;
  },
  getSharePdfUrl(shareToken: string): string {
    const base = API_BASE_URL.startsWith('http')
      ? API_BASE_URL
      : `${window.location.origin}${API_BASE_URL}`;
    return `${base}/invoices/shared/${shareToken}/pdf`;
  },
};

export const dispatchService = {
  async getAll(params?: {
    invoice_id?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<Dispatch>> {
    const res = await api.get<PaginatedResponse<Dispatch>>('/dispatches', { params });
    return res.data;
  },
  async getById(id: string): Promise<Dispatch> {
    const res = await api.get<Dispatch>(`/dispatches/${id}`);
    return res.data;
  },
  async create(data: {
    invoice_id: string;
    dispatch_date?: string;
    notes?: string;
    post_immediately?: boolean;
    items?: { product_id: string; quantity: number }[];
  }): Promise<Dispatch> {
    const res = await api.post<Dispatch>('/dispatches', data);
    return res.data;
  },
  async post(id: string): Promise<Dispatch> {
    const res = await api.post<Dispatch>(`/dispatches/${id}/post`);
    return res.data;
  },
};

export const stockService = {
  async getFinishedGoods(): Promise<FinishedGoodStockSummary[]> {
    const res = await api.get<FinishedGoodStockSummary[]>('/stock/finished-goods');
    return res.data;
  },
  async getMovements(params?: {
    item_id?: string;
    item_type?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<StockMovement>> {
    const res = await api.get<PaginatedResponse<StockMovement>>('/stock/movements', { params });
    return res.data;
  },
  async createMovement(data: {
    item_type: string;
    item_id: string;
    movement_type: string;
    quantity: number;
    unit: string;
    notes?: string;
  }): Promise<StockMovement> {
    const res = await api.post<StockMovement>('/stock/movements', data);
    return res.data;
  },
};

export const settingsService = {
  async getCompany(): Promise<CompanySettings> {
    const res = await api.get<CompanySettings>('/settings/company');
    return res.data;
  },
  async updateCompany(data: Partial<CompanySettings>): Promise<CompanySettings> {
    const res = await api.put<CompanySettings>('/settings/company', data);
    return res.data;
  },
};
