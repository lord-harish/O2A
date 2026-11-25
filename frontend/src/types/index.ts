export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  firebase_uid?: string | null;
  roles: string[];
  is_active: boolean;
  last_login_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface RoleOption {
  id: string;
  name: string;
  description: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Customer {
  id: string;
  customer_code: string;
  name: string;
  type: 'RETAILER' | 'DISTRIBUTOR';
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstin: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  product_code: string;
  name: string;
  description: string | null;
  category: string | null;
  pack_size: string | null;
  pack_size_value: number | null;
  pack_size_unit: string | null;
  selling_price: number;
  gst_rate: number;
  hsn_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductPrice {
  id: string;
  product_id: string;
  price: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  created_at: string;
}

export interface RawMaterial {
  id: string;
  material_code: string;
  name: string;
  description: string | null;
  category: string | null;
  base_unit: string;
  reorder_level: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PackagingMaterial {
  id: string;
  material_code: string;
  name: string;
  description: string | null;
  base_unit: string;
  reorder_level: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  supplier_code: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstin: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BOMItem {
  id: string;
  bom_id: string;
  material_type: 'RAW_MATERIAL' | 'PACKAGING';
  material_id: string;
  material_name: string | null;
  quantity: number;
  unit: string;
}

export interface BOM {
  id: string;
  bom_code: string;
  product_id: string;
  product_name: string | null;
  batch_size: number;
  batch_unit: string;
  expected_output: number;
  output_unit: string;
  version: number;
  is_active: boolean;
  items: BOMItem[];
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  user_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  timestamp: string;
  ip_address: string | null;
}

export interface DashboardStats {
  products: number;
  customers: number;
  raw_materials: number;
  packaging_materials: number;
  suppliers: number;
  active_boms: number;
  pending_orders?: number;
  total_orders?: number;
  posted_invoices?: number;
  posted_dispatches?: number;
}

export interface CompanySettings {
  id: string;
  company_name: string;
  company_address: string | null;
  company_state: string;
  company_state_code: string | null;
  company_gstin: string | null;
  invoice_prefix: string;
  financial_year: string;
  updated_at: string;
}

export interface FinishedGoodStockSummary {
  product_id: string;
  product_code: string;
  product_name: string;
  pack_size: string | null;
  on_hand: number;
  reserved: number;
  available: number;
}

export interface StockMovement {
  id: string;
  item_type: string;
  item_id: string;
  movement_type: string;
  quantity: number;
  unit: string;
  source_type: string | null;
  source_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface StockCheckItem {
  product_id: string;
  product_code: string;
  product_name: string;
  on_hand: number;
  reserved_by_others: number;
  available: number;
  requested: number;
  shortage: number;
  sufficient: boolean;
}

export interface OrderStockCheckResponse {
  order_id: string;
  order_number: string;
  all_sufficient: boolean;
  items: StockCheckItem[];
}

export type OrderStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'INVOICED'
  | 'PARTIALLY_DISPATCHED'
  | 'DISPATCHED'
  | 'CANCELLED';

export interface SalesOrderItem {
  id: string;
  sales_order_id: string;
  product_id: string;
  product_code: string | null;
  product_name: string | null;
  pack_size: string | null;
  hsn_code: string | null;
  quantity: number;
  unit_price: number;
  discount: number;
  taxable_value: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  line_total: number;
}

export interface SalesOrder {
  id: string;
  order_number: string;
  customer_id: string;
  customer_name: string | null;
  customer_code: string | null;
  customer_state: string | null;
  customer_gstin: string | null;
  salesman_id: string;
  salesman_name: string | null;
  order_date: string;
  status: OrderStatus;
  notes: string | null;
  subtotal: number;
  discount_total: number;
  taxable_value: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  grand_total: number;
  submitted_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  rejected_at: string | null;
  rejected_by: string | null;
  rejection_reason: string | null;
  invoice_id: string | null;
  invoice_number: string | null;
  items: SalesOrderItem[];
  created_at: string;
  updated_at: string;
}

export interface CustomerSalesSummary {
  customer_id: string;
  customer_code: string;
  customer_name: string;
  customer_type: string;
  city: string | null;
  state: string | null;
  gstin: string | null;
  order_count: number;
  total_sales: number;
  last_order_date: string | null;
  orders: SalesOrder[];
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id: string;
  product_code: string | null;
  description: string;
  hsn_code: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  discount: number;
  taxable_value: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  line_total: number;
  dispatched_quantity: number;
  remaining_quantity: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  sales_order_id: string;
  order_number: string | null;
  customer_id: string;
  customer_name: string | null;
  customer_gstin: string | null;
  customer_state: string | null;
  invoice_date: string;
  financial_year: string;
  place_of_supply: string;
  taxable_value: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  grand_total: number;
  status: 'POSTED' | 'CANCELLED';
  share_token: string;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  created_by: string | null;
  created_at: string;
  items: InvoiceItem[];
}

export interface DispatchItem {
  id: string;
  dispatch_id: string;
  product_id: string;
  product_code: string | null;
  product_name: string | null;
  quantity: number;
}

export interface Dispatch {
  id: string;
  dispatch_number: string;
  invoice_id: string;
  invoice_number: string | null;
  customer_name: string | null;
  dispatch_date: string;
  status: 'DRAFT' | 'POSTED';
  notes: string | null;
  created_by: string | null;
  posted_by: string | null;
  posted_at: string | null;
  created_at: string;
  items: DispatchItem[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface ApiError {
  detail: string;
}
