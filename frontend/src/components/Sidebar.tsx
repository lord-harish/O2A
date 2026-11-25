import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Box,
  ClipboardList,
  Factory,
  FileSearch,
  FileText,
  LayoutDashboard,
  Package,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
  Wheat,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  label: string;
  to?: string;
  icon: typeof LayoutDashboard;
  roles?: string[];
  comingSoon?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Orders', to: '/orders', icon: ShoppingCart, roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
  { label: 'Invoices', to: '/invoices', icon: FileText, roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
  { label: 'Dispatches', to: '/dispatches', icon: Send, roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
  { label: 'Purchases', to: '/purchases', icon: ShoppingBag, roles: ['ADMIN', 'PRODUCTION', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
  { label: 'Production', to: '/production', icon: Factory, roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
  { label: 'Inventory Ledger', to: '/inventory', icon: Warehouse, roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
  { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['ADMIN', 'PRODUCTION', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
  { label: 'Customers', to: '/customers', icon: Users, roles: ['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
  { label: 'Products', to: '/products', icon: Package, roles: ['ADMIN', 'PRODUCTION', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
  { label: 'Raw Materials', to: '/raw-materials', icon: Wheat, roles: ['ADMIN', 'PRODUCTION'] },
  { label: 'Packaging', to: '/packaging-materials', icon: Box, roles: ['ADMIN', 'PRODUCTION'] },
  { label: 'BOM', to: '/bom', icon: ClipboardList, roles: ['ADMIN', 'PRODUCTION'] },
  { label: 'Suppliers', to: '/suppliers', icon: Truck, roles: ['ADMIN'] },
  { label: 'Users', to: '/users', icon: ShieldCheck, roles: ['ADMIN'] },
  { label: 'Audit Logs', to: '/audit-logs', icon: FileSearch, roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'] },
  { label: 'Settings', to: '/settings', icon: Settings, roles: ['ADMIN'] },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { hasAnyRole } = useAuth();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || hasAnyRole(item.roles)
  );

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-xs">
            O2A
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 leading-tight">O2A</div>
            <div className="text-[11px] text-slate-500 leading-tight">Order to Audit</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to!}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 text-xs text-slate-400">
        Phase 3 · Production, Costing & Stock Ledger
      </div>
    </div>
  );

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
