import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { CloseIcon } from '@/components/ui/Icons';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  label: string;
  to: string;
  roles?: string[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [{ label: 'Dashboard', to: '/dashboard' }],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Orders', to: '/orders', roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'Customers', to: '/customers', roles: ['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
      { label: 'Invoices', to: '/invoices', roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'Dispatches', to: '/dispatches', roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'Payments', to: '/payments', roles: ['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'Receivables & Ageing', to: '/receivables', roles: ['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
    ],
  },
  {
    title: 'Production',
    items: [
      { label: 'Production Runs', to: '/production', roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'BOM Master', to: '/bom', roles: ['ADMIN', 'PRODUCTION'] },
      { label: 'Raw Materials', to: '/raw-materials', roles: ['ADMIN', 'PRODUCTION'] },
      { label: 'Packaging', to: '/packaging-materials', roles: ['ADMIN', 'PRODUCTION'] },
    ],
  },
  {
    title: 'Inventory',
    items: [
      { label: 'Stock Ledger', to: '/inventory', roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'Finished Goods', to: '/stock', roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'] },
      { label: 'Products', to: '/products', roles: ['ADMIN', 'PRODUCTION', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
      { label: 'Purchases', to: '/purchases', roles: ['ADMIN', 'PRODUCTION', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
      { label: 'Suppliers', to: '/suppliers', roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Reports',
    items: [
      { label: 'Reports & Exports', to: '/reports', roles: ['ADMIN', 'PRODUCTION', 'ACCOUNTANT', 'OWNER', 'AUDITOR'] },
    ],
  },
  {
    title: 'Audit',
    items: [
      { label: 'Audit Trail', to: '/audit-logs', roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'] },
      { label: 'Reconciliation', to: '/reconciliation', roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'] },
      { label: 'Month-End Audit', to: '/month-end', roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'] },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Users', to: '/users', roles: ['ADMIN'] },
      { label: 'Company & GST Settings', to: '/settings', roles: ['ADMIN'] },
    ],
  },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { hasAnyRole } = useAuth();

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || hasAnyRole(item.roles)),
  })).filter((group) => group.items.length > 0);

  const navContent = (
    <div className="flex flex-col h-full bg-white">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-300/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-brand-600 text-white font-bold flex items-center justify-center text-xs tracking-wider">
            O2A
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 leading-tight">O2A ERP</div>
            <div className="text-[11px] text-slate-500 leading-tight">Order to Audit</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1.5 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `block px-2.5 py-1.5 rounded text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 border border-brand-200 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 text-[11px] text-slate-500 flex items-center justify-between">
        <Link to="/terms" className="hover:text-slate-800 hover:underline">
          Terms
        </Link>
        <Link to="/privacy" className="hover:text-slate-800 hover:underline">
          Privacy
        </Link>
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
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-white border-r border-slate-300/80 transform transition-transform duration-150 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
