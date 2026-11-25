import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Dashboard from '@/pages/Dashboard';
import Unauthorized from '@/pages/Unauthorized';
import NotFound from '@/pages/NotFound';
import CustomerList from '@/pages/customers/CustomerList';
import CustomerForm from '@/pages/customers/CustomerForm';
import CustomerSales from '@/pages/customers/CustomerSales';
import ProductList from '@/pages/products/ProductList';
import ProductForm from '@/pages/products/ProductForm';
import RawMaterialList from '@/pages/raw-materials/RawMaterialList';
import RawMaterialForm from '@/pages/raw-materials/RawMaterialForm';
import PackagingMaterialList from '@/pages/packaging-materials/PackagingMaterialList';
import PackagingMaterialForm from '@/pages/packaging-materials/PackagingMaterialForm';
import SupplierList from '@/pages/suppliers/SupplierList';
import SupplierForm from '@/pages/suppliers/SupplierForm';
import BomList from '@/pages/bom/BomList';
import BomForm from '@/pages/bom/BomForm';
import BomDetail from '@/pages/bom/BomDetail';
import UsersPage from '@/pages/UsersPage';
import AuditLogsPage from '@/pages/AuditLogsPage';
import OrderList from '@/pages/orders/OrderList';
import QuickOrderPage from '@/pages/orders/QuickOrderPage';
import OrderDetail from '@/pages/orders/OrderDetail';
import InvoiceList from '@/pages/invoices/InvoiceList';
import InvoiceDetail from '@/pages/invoices/InvoiceDetail';
import DispatchList from '@/pages/dispatches/DispatchList';
import FinishedStockPage from '@/pages/stock/FinishedStockPage';
import CompanySettingsPage from '@/pages/settings/CompanySettingsPage';
import PurchaseList from '@/pages/purchases/PurchaseList';
import PurchaseForm from '@/pages/purchases/PurchaseForm';
import ProductionList from '@/pages/production/ProductionList';
import ProductionForm from '@/pages/production/ProductionForm';
import ProductionDetail from '@/pages/production/ProductionDetail';
import InventoryLedgerPage from '@/pages/inventory/InventoryLedgerPage';
import ProductionReportsPage from '@/pages/reports/ProductionReportsPage';
import PaymentList from '@/pages/payments/PaymentList';
import PaymentForm from '@/pages/payments/PaymentForm';
import PaymentDetail from '@/pages/payments/PaymentDetail';
import ReceivablesPage from '@/pages/payments/ReceivablesPage';
import CustomerStatementPage from '@/pages/payments/CustomerStatementPage';
import ReconciliationPage from '@/pages/audit/ReconciliationPage';
import MonthEndPage from '@/pages/audit/MonthEndPage';
import TermsPage from '@/pages/legal/TermsPage';
import PrivacyPage from '@/pages/legal/PrivacyPage';

function ProtectedRoute({ allowedRoles }: { allowedRoles?: string[] }) {
  const { loading, isAuthenticated, hasAnyRole } = useAuth();

  if (loading) {
    return <LoadingSpinner fullPage message="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !hasAnyRole(allowedRoles)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Register />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Sales Loop (Phase 2) */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']} />}>
            <Route path="/orders" element={<OrderList />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
            <Route path="/invoices" element={<InvoiceList />} />
            <Route path="/invoices/:id" element={<InvoiceDetail />} />
            <Route path="/dispatches" element={<DispatchList />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN']} />}>
            <Route path="/orders/new" element={<QuickOrderPage />} />
          </Route>

          {/* Finished Stock Ledger */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION', 'OWNER', 'AUDITOR', 'ACCOUNTANT']} />}>
            <Route path="/stock" element={<FinishedStockPage />} />
            <Route path="/inventory" element={<InventoryLedgerPage />} />
            <Route path="/purchases" element={<PurchaseList />} />
            <Route path="/production" element={<ProductionList />} />
            <Route path="/production/:id" element={<ProductionDetail />} />
            <Route path="/reports" element={<ProductionReportsPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION']} />}>
            <Route path="/purchases/new" element={<PurchaseForm />} />
            <Route path="/production/new" element={<ProductionForm />} />
          </Route>

          {/* Customers */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']} />}>
            <Route path="/customers" element={<CustomerList />} />
            <Route path="/customers/:id/sales" element={<CustomerSales />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/customers/new" element={<CustomerForm />} />
            <Route path="/customers/:id/edit" element={<CustomerForm />} />
          </Route>

          {/* Products */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']} />}>
            <Route path="/products" element={<ProductList />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/products/new" element={<ProductForm />} />
            <Route path="/products/:id/edit" element={<ProductForm />} />
          </Route>

          {/* Raw Materials */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION']} />}>
            <Route path="/raw-materials" element={<RawMaterialList />} />
            <Route path="/raw-materials/new" element={<RawMaterialForm />} />
            <Route path="/raw-materials/:id/edit" element={<RawMaterialForm />} />
          </Route>

          {/* Packaging Materials */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION']} />}>
            <Route path="/packaging-materials" element={<PackagingMaterialList />} />
            <Route path="/packaging-materials/new" element={<PackagingMaterialForm />} />
            <Route path="/packaging-materials/:id/edit" element={<PackagingMaterialForm />} />
          </Route>

          {/* Suppliers */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/suppliers" element={<SupplierList />} />
            <Route path="/suppliers/new" element={<SupplierForm />} />
            <Route path="/suppliers/:id/edit" element={<SupplierForm />} />
          </Route>

          {/* BOM */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION']} />}>
            <Route path="/bom" element={<BomList />} />
            <Route path="/bom/new" element={<BomForm />} />
            <Route path="/bom/:id" element={<BomDetail />} />
            <Route path="/bom/:id/edit" element={<BomForm />} />
          </Route>

          {/* Users, Audit, Settings */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/settings" element={<CompanySettingsPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT']} />}>
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/reconciliation" element={<ReconciliationPage />} />
            <Route path="/month-end" element={<MonthEndPage />} />
            <Route path="/payments" element={<PaymentList />} />
            <Route path="/payments/:id" element={<PaymentDetail />} />
            <Route path="/receivables" element={<ReceivablesPage />} />
            <Route path="/receivables/statement" element={<CustomerStatementPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/payments/new" element={<PaymentForm />} />
          </Route>

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
