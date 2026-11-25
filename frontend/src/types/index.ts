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
