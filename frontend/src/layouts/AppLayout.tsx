import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ClipboardList,
  LayoutDashboard,
  Package,
  PlusCircle,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { useAuth } from '@/contexts/AuthContext';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { hasAnyRole } = useAuth();

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header onMenuToggle={() => setSidebarOpen((prev) => !prev)} />
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation optimized for one-hand salesman order entry */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex lg:hidden">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
              isActive ? 'text-indigo-600' : 'text-slate-500'
            }`
          }
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          Home
        </NavLink>
        {hasAnyRole(['ADMIN', 'SALESMAN']) && (
          <NavLink
            to="/orders/new"
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`
            }
          >
            <PlusCircle className="w-5 h-5 mb-0.5" />
            New Order
          </NavLink>
        )}
        {hasAnyRole(['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']) && (
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`
            }
          >
            <ShoppingCart className="w-5 h-5 mb-0.5" />
            Orders
          </NavLink>
        )}
        {hasAnyRole(['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']) && (
          <NavLink
            to="/customers"
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`
            }
          >
            <Users className="w-5 h-5 mb-0.5" />
            Customers
          </NavLink>
        )}
        {!hasAnyRole(['SALESMAN']) && hasAnyRole(['PRODUCTION']) && (
          <NavLink
            to="/bom"
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`
            }
          >
            <ClipboardList className="w-5 h-5 mb-0.5" />
            BOM
          </NavLink>
        )}
        <NavLink
          to="/products"
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${
              isActive ? 'text-indigo-600' : 'text-slate-500'
            }`
          }
        >
          <Package className="w-5 h-5 mb-0.5" />
          Products
        </NavLink>
      </nav>
    </div>
  );
}
