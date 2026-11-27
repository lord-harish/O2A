import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { BrandLogo } from '@/components/BrandLogo';
import {
  ArchiveIcon,
  BarChartIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClipboardListIcon,
  ClockIcon,
  CloseIcon,
  CreditCardIcon,
  FactoryIcon,
  FileTextIcon,
  LayersIcon,
  LayoutDashboardIcon,
  PackageIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  TruckIcon,
  UsersIcon,
} from '@/components/ui/Icons';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  label: string;
  to: string;
  roles?: string[];
  icon: ReactNode;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      {
        label: 'Dashboard',
        to: '/dashboard',
        icon: <LayoutDashboardIcon className="w-4 h-4" />,
      },
    ],
  },
  {
    title: 'Sales',
    items: [
      {
        label: 'Orders',
        to: '/orders',
        roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <ShoppingBagIcon className="w-4 h-4" />,
      },
      {
        label: 'Customers',
        to: '/customers',
        roles: ['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR'],
        icon: <UsersIcon className="w-4 h-4" />,
      },
      {
        label: 'Invoices',
        to: '/invoices',
        roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <FileTextIcon className="w-4 h-4" />,
      },
      {
        label: 'Dispatches',
        to: '/dispatches',
        roles: ['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <TruckIcon className="w-4 h-4" />,
      },
      {
        label: 'Payments',
        to: '/payments',
        roles: ['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <CreditCardIcon className="w-4 h-4" />,
      },
      {
        label: 'Receivables',
        to: '/receivables',
        roles: ['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <ClockIcon className="w-4 h-4" />,
      },
    ],
  },
  {
    title: 'Production',
    items: [
      {
        label: 'Production Runs',
        to: '/production',
        roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <FactoryIcon className="w-4 h-4" />,
      },
      {
        label: 'BOM Master',
        to: '/bom',
        roles: ['ADMIN', 'PRODUCTION'],
        icon: <LayersIcon className="w-4 h-4" />,
      },
      {
        label: 'Finished Goods',
        to: '/stock',
        roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <ArchiveIcon className="w-4 h-4" />,
      },
    ],
  },
  {
    title: 'Inventory',
    items: [
      {
        label: 'Raw Materials',
        to: '/raw-materials',
        roles: ['ADMIN', 'PRODUCTION'],
        icon: <PackageIcon className="w-4 h-4" />,
      },
      {
        label: 'Packaging',
        to: '/packaging-materials',
        roles: ['ADMIN', 'PRODUCTION'],
        icon: <PackageIcon className="w-4 h-4" />,
      },
      {
        label: 'Stock Ledger',
        to: '/inventory',
        roles: ['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR'],
        icon: <ClipboardListIcon className="w-4 h-4" />,
      },
      {
        label: 'Purchases',
        to: '/purchases',
        roles: ['ADMIN', 'PRODUCTION', 'ACCOUNTANT', 'OWNER', 'AUDITOR'],
        icon: <ShoppingBagIcon className="w-4 h-4" />,
      },
      {
        label: 'Suppliers',
        to: '/suppliers',
        roles: ['ADMIN'],
        icon: <TruckIcon className="w-4 h-4" />,
      },
      {
        label: 'Products',
        to: '/products',
        roles: ['ADMIN', 'PRODUCTION', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR'],
        icon: <LayersIcon className="w-4 h-4" />,
      },
    ],
  },
  {
    title: 'Reports',
    items: [
      {
        label: 'Reports & Exports',
        to: '/reports',
        roles: ['ADMIN', 'PRODUCTION', 'ACCOUNTANT', 'OWNER', 'AUDITOR'],
        icon: <BarChartIcon className="w-4 h-4" />,
      },
    ],
  },
  {
    title: 'Audit',
    items: [
      {
        label: 'Audit Trail',
        to: '/audit-logs',
        roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'],
        icon: <ShieldCheckIcon className="w-4 h-4" />,
      },
      {
        label: 'Reconciliation',
        to: '/reconciliation',
        roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'],
        icon: <CheckCircleIcon className="w-4 h-4" />,
      },
      {
        label: 'Month-End',
        to: '/month-end',
        roles: ['ADMIN', 'AUDITOR', 'OWNER', 'ACCOUNTANT'],
        icon: <CalendarIcon className="w-4 h-4" />,
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        label: 'Users',
        to: '/users',
        roles: ['ADMIN'],
        icon: <UsersIcon className="w-4 h-4" />,
      },
      {
        label: 'Settings',
        to: '/settings',
        roles: ['ADMIN'],
        icon: <SettingsIcon className="w-4 h-4" />,
      },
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
    <div className="flex flex-col h-full min-h-0 bg-white">
      <div className="min-h-[76px] px-4 flex items-center justify-between border-b border-slate-200/80 shrink-0">
        <Link to="/dashboard" className="flex items-center min-w-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2" onClick={onClose}>
          <BrandLogo compact priority />
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          aria-label="Close navigation"
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-3 py-5 space-y-5" aria-label="Primary navigation">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 min-h-9 px-3 py-2 rounded-lg text-[13px] font-medium transition-[color,background-color,box-shadow] duration-150 border border-transparent ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 border-brand-100 font-semibold shadow-[0_1px_1px_rgba(15,23,42,0.02)]'
                        : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                    }`
                  }
                >
                  <span className="shrink-0 opacity-85">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="m-3 mt-0 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-3 text-[11px] text-slate-500 space-y-2 shrink-0">
        <div className="flex items-center gap-2 text-slate-700 font-semibold">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span>Audit ledger is active</span>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200/80 pt-2">
          <Link to="/terms" className="hover:text-slate-800 hover:underline">
            Terms of Service
          </Link>
          <Link to="/privacy" className="hover:text-slate-800 hover:underline">
            Privacy Policy
          </Link>
        </div>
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
        className={`fixed inset-y-0 left-0 z-50 w-[17rem] bg-white border-r border-slate-200 shadow-[10px_0_32px_rgba(15,23,42,0.05)] transform transition-transform duration-200 lg:static lg:h-full lg:overflow-hidden lg:translate-x-0 shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
