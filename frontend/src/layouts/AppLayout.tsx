import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { useAuth } from '@/contexts/AuthContext';
import { FactoryIcon, LayoutDashboardIcon, PlusIcon, ShoppingBagIcon, UsersIcon } from '@/components/ui/Icons';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { hasAnyRole } = useAuth();
  const { pathname } = useLocation();
  const pageScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    pageScrollRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="o2a-app-canvas min-h-screen lg:h-screen lg:overflow-hidden flex bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-700 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:min-h-0">
        <Header onMenuToggle={() => setSidebarOpen((prev) => !prev)} />
        <div
          ref={pageScrollRef}
          className="flex-1 flex flex-col min-h-0 lg:overflow-y-auto lg:overscroll-y-contain"
        >
          <main id="main-content" className="grow shrink-0 p-4 sm:p-6 pb-24 lg:pb-6 max-w-[1440px] w-full mx-auto focus:outline-none" tabIndex={-1}>
            <Outlet />
          </main>
          <footer className="hidden lg:flex items-center justify-between px-6 py-3 border-t border-slate-200/80 bg-white/70 text-xs text-slate-500 shrink-0">
            <span>O2A Enterprise Operations System <span className="ml-2 text-slate-300">•</span> Audit-ready by design</span>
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
      </div>

      {/* Mobile bottom navigation optimized for quick field salesman order capture */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-slate-200 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] flex lg:hidden" aria-label="Mobile navigation">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex-1 flex min-h-[64px] flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
              isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
            }`
          }
        >
          <LayoutDashboardIcon className="h-4 w-4" />
          <span>Home</span>
        </NavLink>
        {hasAnyRole(['ADMIN', 'SALESMAN']) && (
          <NavLink
            to="/orders/new"
            className={({ isActive }) =>
              `flex-1 flex min-h-[64px] flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            <PlusIcon className="h-4 w-4" />
            <span>Order</span>
          </NavLink>
        )}
        {hasAnyRole(['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']) && (
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `flex-1 flex min-h-[64px] flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            <ShoppingBagIcon className="h-4 w-4" />
            <span>Orders</span>
          </NavLink>
        )}
        {hasAnyRole(['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']) && (
          <NavLink
            to="/customers"
            className={({ isActive }) =>
              `flex-1 flex min-h-[64px] flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            <UsersIcon className="h-4 w-4" />
            <span>Customers</span>
          </NavLink>
        )}
        {!hasAnyRole(['SALESMAN']) && hasAnyRole(['PRODUCTION']) && (
          <NavLink
            to="/production"
            className={({ isActive }) =>
              `flex-1 flex min-h-[64px] flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors ${
                isActive ? 'text-brand-700 bg-brand-50 font-semibold' : 'text-slate-600'
              }`
            }
          >
            <FactoryIcon className="h-4 w-4" />
            <span>Production</span>
          </NavLink>
        )}
      </nav>
    </div>
  );
}
