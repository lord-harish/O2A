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

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Customers */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']} />}>
            <Route path="/customers" element={<CustomerList />} />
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

          {/* Users & Audit */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT']} />}>
            <Route path="/audit-logs" element={<AuditLogsPage />} />
          </Route>

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
