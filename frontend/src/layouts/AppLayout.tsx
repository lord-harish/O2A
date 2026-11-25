import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { useAuth } from '@/contexts/AuthContext';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { hasAnyRole } = useAuth();

  return (
    <div className="min-h-screen flex bg-[#F1F3F5]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header onMenuToggle={() => setSidebarOpen((prev) => !prev)} />
        <main className="flex-1 p-4 sm:p-6 pb-20 lg:pb-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
        <footer className="hidden lg:flex items-center justify-between px-6 py-3 border-t border-slate-300/70 bg-white/70 text-xs text-slate-500">
          <span>O2A Enterprise Operations System</span>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="hover:text-slate-800 hover:underline">
              Terms of Service
            </Link>
            <Link to="/privacy" className="hover:text-slate-800 hover:underline">
              Privacy Policy
            </Link>
          </div>
        </footer>
      </div>

      {/* Mobile bottom navigation optimized for quick field salesman order capture */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-300 flex lg:hidden">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex-1 flex items-center justify-center py-2.5 text-xs font-medium ${
              isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
            }`
          }
        >
          Home
        </NavLink>
        {hasAnyRole(['ADMIN', 'SALESMAN']) && (
          <NavLink
            to="/orders/new"
            className={({ isActive }) =>
              `flex-1 flex items-center justify-center py-2.5 text-xs font-medium ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            + Order
          </NavLink>
        )}
        {hasAnyRole(['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']) && (
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `flex-1 flex items-center justify-center py-2.5 text-xs font-medium ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            Orders
          </NavLink>
        )}
        {hasAnyRole(['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']) && (
          <NavLink
            to="/customers"
            className={({ isActive }) =>
              `flex-1 flex items-center justify-center py-2.5 text-xs font-medium ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            Customers
          </NavLink>
        )}
        {!hasAnyRole(['SALESMAN']) && hasAnyRole(['PRODUCTION']) && (
          <NavLink
            to="/production"
            className={({ isActive }) =>
              `flex-1 flex items-center justify-center py-2.5 text-xs font-medium ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            Production
          </NavLink>
        )}
      </nav>
    </div>
  );
}
