import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardList,
  Factory,
  IndianRupee,
  Package,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  Wheat,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dashboardService } from '@/services/dashboard.service';
import { ownerDashboardService } from '@/services/finance.service';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';

export default function Dashboard() {
  const { user, authProvider, hasAnyRole } = useAuth();
  const isOwnerView = hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']);

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats,
  });

  const { data: ownerData } = useQuery({
    queryKey: ['owner-dashboard'],
    queryFn: ownerDashboardService.getOwner,
    enabled: isOwnerView,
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
      visible: hasAnyRole(['SALESMAN']) && !isOwnerView,
    },
    {
      label: 'Posted Production Runs',
      value: data?.production_runs_posted ?? 0,
      icon: Factory,
      color: 'bg-indigo-50 text-indigo-600',
      visible: !isOwnerView && hasAnyRole(['PRODUCTION']),
    },
    {
      label: 'Posted Purchases',
      value: data?.posted_purchases ?? 0,
      icon: ShoppingBag,
      color: 'bg-blue-50 text-blue-600',
      visible: !isOwnerView && hasAnyRole(['PRODUCTION']),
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            O2A Manufacturing, Sales, Inventory, Receivables & Audit Command Center
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {authProvider === 'firebase' ? 'Firebase Auth Verified' : 'System Healthy'}
          </span>
        </div>
      </div>

      {isOwnerView && ownerData && (
        <>
          {/* Owner Top KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Sales Today ({ownerData.sales.today_orders} Orders)</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {formatCurrency(ownerData.sales.today_sales)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5" />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Pending: {ownerData.sales.pending_approval} · Dispatch Queue: {ownerData.sales.ready_for_dispatch}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Outstanding Receivables</p>
                  <p className="text-2xl font-bold text-rose-600 mt-1">
                    {formatCurrency(ownerData.receivables.total_outstanding)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Collections: {formatCurrency(ownerData.receivables.total_collected)} · Overdue: {formatCurrency(ownerData.receivables.total_overdue)}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Finished Goods & Output</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">
                    {ownerData.inventory.finished_goods_on_hand} pkts
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Factory className="w-5 h-5" />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Produced: {ownerData.production.total_good_output} pkts · Avg Cost: {formatCurrency(ownerData.production.avg_cost_per_packet)}
              </p>
            </Card>

            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Variance & Low Stock</p>
                  <p className="text-2xl font-bold text-amber-600 mt-1">
                    {ownerData.production.variance_alert_count} Alerts
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                High: {ownerData.production.high_alerts} · Low Stock Items: {ownerData.inventory.low_stock_count}
              </p>
            </Card>
          </div>

          {/* Middle Owner Panels: Sales Funnel + Receivables Ageing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Sales & Fulfillment Pipeline</h2>
                <Link to="/orders" className="text-xs text-indigo-600 hover:underline">Open Orders</Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-lg bg-amber-50">
                  <div className="text-lg font-bold text-amber-700">{ownerData.sales.pending_approval}</div>
                  <div className="text-[11px] text-amber-800">Pending Approval</div>
                </div>
                <div className="p-3 rounded-lg bg-blue-50">
                  <div className="text-lg font-bold text-blue-700">{ownerData.sales.approved_ready_for_invoice}</div>
                  <div className="text-[11px] text-blue-800">Approved</div>
                </div>
                <div className="p-3 rounded-lg bg-indigo-50">
                  <div className="text-lg font-bold text-indigo-700">{ownerData.sales.ready_for_dispatch}</div>
                  <div className="text-[11px] text-indigo-800">Ready to Dispatch</div>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50">
                  <div className="text-lg font-bold text-emerald-700">{ownerData.sales.dispatched}</div>
                  <div className="text-[11px] text-emerald-800">Dispatched</div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>System Audit Status:</span>
                <Link to="/reconciliation">
                  <Badge variant={ownerData.audit.healthy ? 'success' : 'danger'}>
                    {ownerData.audit.overall_status}
                  </Badge>
                </Link>
              </div>
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Receivables & Ageing Buckets</h2>
                <Link to="/receivables" className="text-xs text-indigo-600 hover:underline">Ageing Report</Link>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs">
                {[
                  { label: 'Current', val: ownerData.receivables.ageing_buckets.current },
                  { label: '1–30 d', val: ownerData.receivables.ageing_buckets.days_1_30 },
                  { label: '31–60 d', val: ownerData.receivables.ageing_buckets.days_31_60 },
                  { label: '61–90 d', val: ownerData.receivables.ageing_buckets.days_61_90 },
                  { label: '90+ d', val: ownerData.receivables.ageing_buckets.days_90_plus },
                ].map((b) => (
                  <div key={b.label} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-slate-500">{b.label}</div>
                    <div className="font-semibold text-slate-900 mt-0.5">{formatCurrency(b.val)}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Bottom Owner Panels: Variance Alerts, Product Margin, Low Stock */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Variance Alerts</h2>
                <Link to="/reports" className="text-xs text-indigo-600 hover:underline">All Variances</Link>
              </div>
              {ownerData.production.variance_alerts.length === 0 ? (
                <div className="text-xs text-slate-500">All posted batches are within variance tolerance.</div>
              ) : (
                <div className="space-y-2">
                  {ownerData.production.variance_alerts.slice(0, 5).map((a, idx) => (
                    <Link
                      key={idx}
                      to={`/production/${a.production_run_id}`}
                      className="flex items-center justify-between p-2 rounded-lg bg-amber-50/70 hover:bg-amber-100/70 text-xs transition-colors"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{a.product_name} · {a.production_number}</div>
                        <div className="text-slate-600">{a.label}</div>
                      </div>
                      <Badge variant="danger">
                        {a.variance_pct > 0 ? `+${a.variance_pct}%` : `${a.variance_pct}%`}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Costing & Margin / Packet</h2>
                <Link to="/production" className="text-xs text-indigo-600 hover:underline">Runs</Link>
              </div>
              {ownerData.production.product_margins.length === 0 ? (
                <div className="text-xs text-slate-500">Post a production run to compute product margins.</div>
              ) : (
                <div className="space-y-2.5">
                  {ownerData.production.product_margins.map((m) => (
                    <div key={m.product_id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{m.product_name}</span>
                        <span className="text-emerald-700">Margin {formatCurrency(m.margin_per_packet)} ({m.margin_pct}%)</span>
                      </div>
                      <div className="text-slate-500 mt-1">
                        Cost: {formatCurrency(m.cost_per_packet)} · Selling: {formatCurrency(m.selling_price)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Low Stock Monitor</h2>
                <Link to="/inventory" className="text-xs text-indigo-600 hover:underline">Stock Ledger</Link>
              </div>
              {ownerData.inventory.low_stock_items.length === 0 ? (
                <div className="text-xs text-slate-500">All materials are above reorder levels.</div>
              ) : (
                <div className="space-y-2">
                  {ownerData.inventory.low_stock_items.map((item) => (
                    <div key={item.item_id} className="flex items-center justify-between p-2 rounded-lg bg-red-50/70 text-xs">
                      <div>
                        <div className="font-semibold text-slate-900">{item.item_name}</div>
                        <div className="text-slate-500">Reorder at {item.reorder_level}</div>
                      </div>
                      <span className="font-semibold text-rose-700">
                        {item.current_quantity} {item.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      {/* Master Counts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">{card.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{card.value}</p>
                </div>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${card.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {hasAnyRole(['SALESMAN']) && !isOwnerView && (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Quick Order Entry</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Place customer orders quickly with real-time GST preview
              </p>
            </div>
            <Link
              to="/orders/new"
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              + New Order
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
