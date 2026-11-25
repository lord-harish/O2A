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
  posted_purchases?: number;
  production_runs_posted?: number;
  production_good_output?: number;
  production_wastage?: number;
  variance_alerts?: number;
  avg_cost_per_packet?: number;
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
  production_variance_tolerance: number;
  default_payment_terms_days: number;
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
  due_date: string | null;
  financial_year: string;
  place_of_supply: string;
  taxable_value: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  grand_total: number;
  paid_amount: number;
  credited_amount: number;
  outstanding_amount: number;
  payment_status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED' | 'CREDITED';
  status: 'POSTED' | 'CANCELLED' | 'CREDITED';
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

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  material_type: 'RAW_MATERIAL' | 'PACKAGING';
  material_id: string;
  material_code: string | null;
  material_name: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  tax_rate: number;
  taxable_amount: number;
  tax_amount: number;
  total_amount: number;
  batch_number: string | null;
  expiry_date: string | null;
}

export interface Purchase {
  id: string;
  purchase_number: string;
  supplier_id: string;
  supplier_name: string | null;
  purchase_date: string;
  status: 'DRAFT' | 'POSTED' | 'CANCELLED';
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  notes: string | null;
  created_by: string | null;
  posted_at: string | null;
  cancellation_reason: string | null;
  items: PurchaseItem[];
  created_at: string;
  updated_at: string;
}

export interface ProductionConsumption {
  id: string;
  production_run_id: string;
  material_type: 'RAW_MATERIAL' | 'PACKAGING';
  material_id: string;
  material_name: string;
  planned_quantity: number;
  actual_quantity: number;
  damaged_quantity: number;
  total_consumed: number;
  unit: string;
  variance_quantity: number;
  variance_percentage: number;
  is_flagged: boolean;
  unit_cost: number;
  total_cost: number;
}

export interface ProductionWastage {
  id: string;
  production_run_id: string;
  material_type: string;
  material_id: string;
  material_name: string;
  quantity: number;
  unit: string;
  reason: string | null;
}

export interface ProductionCostDetails {
  labour_cost: number;
  gas_cost: number;
  power_cost: number;
  other_overhead: number;
}

export interface ProductionRun {
  id: string;
  production_number: string;
  product_id: string;
  product_code: string | null;
  product_name: string | null;
  bom_id: string;
  bom_code: string | null;
  bom_version: number | null;
  production_date: string;
  batch_count: number;
  planned_output: number;
  actual_good_output: number;
  wastage_output: number;
  output_unit: string;
  yield_percentage: number;
  yield_variance_pct: number;
  yield_flagged: boolean;
  total_material_cost: number;
  total_packaging_cost: number;
  total_overhead_cost: number;
  total_production_cost: number;
  cost_per_packet: number;
  valuation_method: string;
  status: 'DRAFT' | 'POSTED' | 'CANCELLED';
  notes: string | null;
  created_by: string | null;
  posted_at: string | null;
  cancellation_reason: string | null;
  consumptions: ProductionConsumption[];
  wastage_entries: ProductionWastage[];
  cost_details: ProductionCostDetails | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryBalance {
  item_type: 'RAW_MATERIAL' | 'PACKAGING' | 'FINISHED_GOOD';
  item_id: string;
  item_code: string;
  item_name: string;
  category: string | null;
  base_unit: string;
  current_quantity: number;
  display_quantity: number;
  display_unit: string;
  weighted_avg_cost: number;
  display_unit_cost: number;
  reorder_level: number;
  is_low_stock: boolean;
}

export interface StockLedgerRow {
  id: string;
  date: string;
  item_type: string;
  item_id: string;
  item_code: string;
  item_name: string;
  movement_type: string;
  reference: string;
  qty_in: number;
  qty_out: number;
  running_balance: number;
  unit: string;
  unit_cost: number;
  total_cost: number;
  user_name: string | null;
  notes: string | null;
}

export interface StockReconciliationItem {
  item_type: string;
  item_id: string;
  item_code: string;
  item_name: string;
  unit: string;
  ledger_balance: number;
  cached_balance: number;
  difference: number;
  status: 'OK' | 'MISMATCH';
}

export interface StockReportRow {
  item_type: string;
  item_id: string;
  item_code: string;
  item_name: string;
  unit: string;
  opening: number;
  receipts: number;
  production_issues: number;
  wastage: number;
  sales: number;
  adjustments: number;
  closing: number;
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

export interface PaymentAllocation {
  id: string;
  payment_id: string;
  invoice_id: string;
  invoice_number: string | null;
  invoice_date: string | null;
  invoice_total: number;
  allocated_amount: number;
  allocated_at: string;
}

export interface Payment {
  id: string;
  payment_number: string;
  customer_id: string;
  customer_code: string | null;
  customer_name: string | null;
  payment_date: string;
  amount: number;
  allocated_amount: number;
  unallocated_amount: number;
  payment_method: 'CASH' | 'BANK_TRANSFER' | 'UPI' | 'CHEQUE' | 'CARD' | 'OTHER';
  reference_number: string | null;
  bank_cash_account: string | null;
  notes: string | null;
  status: 'DRAFT' | 'POSTED' | 'CANCELLED';
  reversal_of_id: string | null;
  posted_at: string | null;
  cancellation_reason: string | null;
  cancelled_at: string | null;
  created_by: string | null;
  allocations: PaymentAllocation[];
  created_at: string;
  updated_at: string;
}

export interface CreditNote {
  id: string;
  credit_note_number: string;
  invoice_id: string;
  invoice_number: string | null;
  customer_id: string | null;
  customer_name: string | null;
  credit_note_date: string;
  credit_type: 'FINANCIAL' | 'SALES_RETURN';
  reason: string;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
  restock_items: boolean;
  status: 'DRAFT' | 'POSTED' | 'CANCELLED';
  posted_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CustomerReceivableRow {
  customer_id: string;
  customer_code: string;
  customer_name: string;
  customer_type: string;
  invoice_count: number;
  invoiced_total: number;
  credited_total: number;
  paid_total: number;
  outstanding_total: number;
  overdue_total: number;
  unallocated_payments: number;
}

export interface InvoiceReceivableRow {
  invoice_id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  customer_id: string;
  customer_name: string;
  grand_total: number;
  credited_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  payment_status: string;
  days_overdue: number;
}

export interface ReceivableSummary {
  as_of_date: string;
  total_outstanding: number;
  total_overdue: number;
  total_collected: number;
  customers: CustomerReceivableRow[];
  invoices: InvoiceReceivableRow[];
}

export interface AgeingBucketRow {
  customer_id: string;
  customer_code: string;
  customer_name: string;
  current: number;
  days_1_30: number;
  days_31_60: number;
  days_61_90: number;
  days_90_plus: number;
  total: number;
}

export interface ReceivableAgeingReport {
  as_of_date: string;
  items: AgeingBucketRow[];
  grand_total: {
    current: number;
    days_1_30: number;
    days_31_60: number;
    days_61_90: number;
    days_90_plus: number;
    total: number;
  };
}

export interface CustomerStatementEntry {
  date: string;
  document_type: 'INVOICE' | 'PAYMENT' | 'CREDIT_NOTE';
  document_id: string;
  document_number: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface CustomerStatement {
  customer_id: string;
  customer_code: string;
  customer_name: string;
  customer_gstin: string | null;
  opening_balance: number;
  closing_balance: number;
  entries: CustomerStatementEntry[];
}

export interface OwnerDashboard {
  sales: {
    today_date: string;
    today_orders: number;
    today_sales: number;
    pending_approval: number;
    approved_ready_for_invoice: number;
    ready_for_dispatch: number;
    dispatched: number;
    posted_invoices_total: number;
    posted_dispatches_total: number;
  };
  inventory: {
    low_stock_count: number;
    low_stock_items: {
      item_type: string;
      item_id: string;
      item_code: string;
      item_name: string;
      current_quantity: number;
      unit: string;
      reorder_level: number;
    }[];
    finished_goods_on_hand: number;
    finished_goods_summary: FinishedGoodStockSummary[];
    valuation: {
      raw_materials: number;
      packaging: number;
      finished_goods: number;
      total: number;
    };
  };
  production: {
    today_production_runs: number;
    today_good_output: number;
    total_runs_posted: number;
    total_good_output: number;
    total_wastage: number;
    avg_cost_per_packet: number;
    variance_alert_count: number;
    high_alerts: number;
    medium_alerts: number;
    variance_alerts: {
      production_run_id: string;
      production_number: string;
      product_name: string;
      type: string;
      label: string;
      variance_pct: number;
      severity: string;
    }[];
    product_margins: {
      product_id: string;
      product_code: string;
      product_name: string;
      latest_production_number: string;
      cost_per_packet: number;
      selling_price: number;
      margin_per_packet: number;
      margin_pct: number;
    }[];
  };
  receivables: {
    today_collections: number;
    total_collected: number;
    total_outstanding: number;
    total_overdue: number;
    ageing_buckets: {
      current: number;
      days_1_30: number;
      days_31_60: number;
      days_61_90: number;
      days_90_plus: number;
      total: number;
    };
    top_customers: CustomerReceivableRow[];
  };
  audit: {
    healthy: boolean;
    overall_status: string;
    checks: { key: string; label: string; status: string; issue_count: number }[];
  };
  posted_purchases: number;
}

export interface ReconciliationCheck {
  key: string;
  label: string;
  status: 'OK' | 'MISMATCH';
  checked_count: number;
  issue_count: number;
  issues: { entity_type: string; entity_id: string; reference: string; detail: string }[];
}

export interface SystemReconciliationReport {
  checked_at: string;
  healthy: boolean;
  overall_status: string;
  checks: ReconciliationCheck[];
}

export interface MonthEndReport {
  year: number;
  month: number;
  period_label: string;
  date_from: string;
  date_to: string;
  summary: Record<string, number>;
  checklist: { key: string; label: string; passed: boolean }[];
  reconciliation: SystemReconciliationReport;
  ready_for_audit: boolean;
  status_label: string;
}

export interface AuditSummaryReport {
  period: string;
  year: number;
  month: number;
  sales: { invoices: number; taxable_sales: number; gst: number; gross_sales: number };
  purchases: { purchase_count: number; purchase_value: number };
  production: { runs: number; good_output: number; variance_alerts: number };
  inventory: { raw_materials_value: number; packaging_value: number; finished_goods_value: number };
  collections: { collected: number };
  receivables: { outstanding: number; overdue: number; ageing_buckets: Record<string, number> };
  checklist: { key: string; label: string; passed: boolean }[];
  ready_for_audit: boolean;
  status_label: string;
}

export interface DocumentTrace {
  entity_type: string;
  entity_id: string;
  chain: { step: string; entity_type: string; id: string; reference: string; status: string }[];
  audit_events: { id: string; action: string; user_name: string; timestamp: string; new_values: Record<string, unknown> | null }[];
}
