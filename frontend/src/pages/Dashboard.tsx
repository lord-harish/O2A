import { useQuery } from '@tanstack/react-query';
import {
  Box,
  CheckCircle2,
  ClipboardList,
  Factory,
  FileText,
  Package,
  Send,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  Wheat,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dashboardService } from '@/services/dashboard.service';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { getApiErrorMessage } from '@/utils/format';

export default function Dashboard() {
  const { user, authProvider, hasAnyRole } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats,
  });

  if (isLoading) {
    return <LoadingSpinner message="Loading dashboard..." />;
  }

  if (error) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(error, 'Failed to load dashboard statistics')}
      </div>
    );
  }

  const statCards = [
    {
      label: 'Pending Orders',
      value: data?.pending_orders ?? 0,
      icon: ShoppingCart,
      color: 'bg-amber-50 text-amber-600',
      visible: hasAnyRole(['ADMIN', 'SALESMAN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']),
    },
    {
      label: 'Posted Invoices',
      value: data?.posted_invoices ?? 0,
      icon: FileText,
      color: 'bg-indigo-50 text-indigo-600',
      visible: hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']),
    },
    {
      label: 'Posted Dispatches',
      value: data?.posted_dispatches ?? 0,
      icon: Send,
      color: 'bg-emerald-50 text-emerald-600',
      visible: hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']),
    },
    {
      label: 'Posted Production Runs',
      value: data?.production_runs_posted ?? 0,
      icon: Factory,
      color: 'bg-indigo-50 text-indigo-600',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR']),
    },
    {
      label: 'Posted Purchases',
      value: data?.posted_purchases ?? 0,
      icon: ShoppingBag,
      color: 'bg-blue-50 text-blue-600',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER', 'ACCOUNTANT', 'AUDITOR']),
    },
    {
      label: 'Products',
      value: data?.products ?? 0,
      icon: Package,
      color: 'bg-indigo-50 text-indigo-600',
      visible: true,
    },
    {
      label: 'Customers',
      value: data?.customers ?? 0,
      icon: Users,
      color: 'bg-emerald-50 text-emerald-600',
      visible: hasAnyRole(['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']),
    },
    {
      label: 'Raw Materials',
      value: data?.raw_materials ?? 0,
      icon: Wheat,
      color: 'bg-amber-50 text-amber-600',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']),
    },
    {
      label: 'Packaging Materials',
      value: data?.packaging_materials ?? 0,
      icon: Box,
      color: 'bg-purple-50 text-purple-600',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']),
    },
    {
      label: 'Suppliers',
      value: data?.suppliers ?? 0,
      icon: Truck,
      color: 'bg-blue-50 text-blue-600',
      visible: hasAnyRole(['ADMIN', 'OWNER']),
    },
    {
      label: 'Active BOMs',
      value: data?.active_boms ?? 0,
      icon: ClipboardList,
      color: 'bg-rose-50 text-rose-600',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']),
    },
  ].filter((c) => c.visible);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">O2A Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">
          Welcome back, {user?.name}. Live operational overview from database records.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{card.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <Card title="System Status">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-2.5 text-slate-700">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Database connected</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              Authentication active (
              {authProvider === 'firebase' ? 'Firebase Auth' : 'Local JWT'})
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Role access active ({user?.roles.join(', ')})</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
