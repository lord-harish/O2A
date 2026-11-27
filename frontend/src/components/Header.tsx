import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { ownerDashboardService } from '@/services/finance.service';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { BellIcon, ChevronRightIcon, MenuIcon, PlusIcon } from '@/components/ui/Icons';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface HeaderProps {
  onMenuToggle: () => void;
}

const ROUTE_META: { match: string; section: string; label: string }[] = [
  { match: '/dashboard', section: 'Overview', label: 'Dashboard' },
  { match: '/orders/new', section: 'Sales', label: 'New Sales Order' },
  { match: '/orders', section: 'Sales', label: 'Sales Orders' },
  { match: '/customers', section: 'Sales', label: 'Customers' },
  { match: '/invoices', section: 'Sales', label: 'GST Invoices' },
  { match: '/dispatches', section: 'Sales', label: 'Dispatches' },
  { match: '/payments/new', section: 'Sales', label: 'Record Payment' },
  { match: '/payments', section: 'Sales', label: 'Payments' },
  { match: '/receivables', section: 'Sales', label: 'Receivables & Ageing' },
  { match: '/production/new', section: 'Production', label: 'New Production Run' },
  { match: '/production', section: 'Production', label: 'Production Runs' },
  { match: '/bom', section: 'Production', label: 'Bills of Materials' },
  { match: '/stock', section: 'Production', label: 'Finished Goods Stock' },
  { match: '/raw-materials', section: 'Inventory', label: 'Raw Materials' },
  { match: '/packaging-materials', section: 'Inventory', label: 'Packaging Materials' },
  { match: '/inventory', section: 'Inventory', label: 'Stock Ledger' },
  { match: '/purchases/new', section: 'Inventory', label: 'New Purchase' },
  { match: '/purchases', section: 'Inventory', label: 'Material Purchases' },
  { match: '/suppliers', section: 'Inventory', label: 'Suppliers' },
  { match: '/products', section: 'Inventory', label: 'Products' },
  { match: '/reports', section: 'Reports', label: 'Reports & Exports' },
  { match: '/audit-logs', section: 'Audit', label: 'Audit Trail' },
  { match: '/reconciliation', section: 'Audit', label: 'System Reconciliation' },
  { match: '/month-end', section: 'Audit', label: 'Month-End Close' },
  { match: '/users', section: 'Administration', label: 'Users' },
  { match: '/settings', section: 'Administration', label: 'Company Settings' },
];

export function Header({ onMenuToggle }: HeaderProps) {
  const { user, logout, hasAnyRole } = useAuth();
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const isOwnerView = hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']);

  const { data: ownerData } = useQuery({
    queryKey: ['owner-dashboard'],
    queryFn: ownerDashboardService.getOwner,
    enabled: isOwnerView,
  });

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const routeInfo = useMemo(() => {
    const found = ROUTE_META.find((r) => location.pathname.startsWith(r.match));
    return found ?? { section: 'Workspace', label: 'Operations' };
  }, [location.pathname]);

  const notifications = useMemo(() => {
    if (!ownerData) return [];
    const list: { id: string; title: string; detail: string; to: string; tone: 'warning' | 'danger' | 'info' }[] = [];
    if (ownerData.sales.pending_approval > 0) {
      list.push({
        id: 'pending-orders',
        title: `${ownerData.sales.pending_approval} order(s) pending review`,
        detail: 'Verify finished stock and approve for invoicing',
        to: '/orders',
        tone: 'warning',
      });
    }
    if (ownerData.inventory.low_stock_count > 0) {
      list.push({
        id: 'low-stock',
        title: `${ownerData.inventory.low_stock_count} material(s) below reorder level`,
        detail: ownerData.inventory.low_stock_items
          .slice(0, 2)
          .map((i) => i.item_name)
          .join(', '),
        to: '/inventory',
        tone: 'danger',
      });
    }
    if (ownerData.production.variance_alert_count > 0) {
      list.push({
        id: 'variance',
        title: `${ownerData.production.variance_alert_count} batch variance alert(s)`,
        detail: 'Review material or yield deviations',
        to: '/production',
        tone: 'warning',
      });
    }
    if (!ownerData.audit.healthy) {
      list.push({
        id: 'audit',
        title: 'Reconciliation mismatch detected',
        detail: `Audit check status: ${ownerData.audit.overall_status}`,
        to: '/reconciliation',
        tone: 'danger',
      });
    }
    return list;
  }, [ownerData]);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_0_rgba(15,23,42,0.02)] px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onMenuToggle}
          className="lg:hidden inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 shrink-0"
          aria-label="Open navigation menu"
        >
          <MenuIcon className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-xs min-w-0 truncate">
          <span className="hidden sm:inline font-semibold text-slate-500 uppercase tracking-wider">
            {routeInfo.section}
          </span>
          <ChevronRightIcon className="hidden sm:inline w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-semibold text-slate-900 truncate">{routeInfo.label}</span>
          <span className="hidden xl:inline text-slate-300 px-1.5">|</span>
          <span className="hidden xl:inline text-[11px] text-slate-500 font-mono">
            {todayFormatted}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {hasAnyRole(['ADMIN', 'SALESMAN']) && (
          <Link
            to="/orders/new"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-[0_1px_2px_rgba(7,29,70,0.18)] transition-colors"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            Order
          </Link>
        )}

        {isOwnerView && (
          <div className="hidden xl:flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
            <span className={`h-1.5 w-1.5 rounded-full ${ownerData?.audit.healthy === false ? 'bg-amber-500' : 'bg-emerald-500'}`} aria-hidden="true" />
            <span>{ownerData?.audit.healthy === false ? 'Audit review needed' : 'Ledger monitoring active'}</span>
          </div>
        )}

        {isOwnerView && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
              aria-label="Operational alerts"
              title="Operational alerts"
            >
              <BellIcon className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-md border border-slate-300 z-50 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Operational Alerts
                  </span>
                  <Badge variant={notifications.length > 0 ? 'warning' : 'success'}>
                    {notifications.length}
                  </Badge>
                </div>
                {notifications.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">
                    All workflows and inventory thresholds are clear.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <Link
                        key={n.id}
                        to={n.to}
                        onClick={() => setNotifOpen(false)}
                        className="block px-4 py-3 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                          <Badge variant={n.tone}>Action</Badge>
                        </div>
                        {n.detail && (
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{n.detail}</p>
                        )}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <ThemeToggle />

        {user && (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200 text-right">
            <div className="hidden sm:block">
              <div className="text-xs font-semibold text-slate-900 leading-tight">{user.name}</div>
              <div className="text-[11px] text-slate-500 leading-tight">{user.email}</div>
            </div>
            <div className="hidden md:flex items-center gap-1">
              {user.roles.map((role) => (
                <Badge key={role} variant="default">
                  {role}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <Button variant="secondary" size="sm" onClick={() => void logout()}>
          Sign Out
        </Button>
      </div>
    </header>
  );
}
