import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { dashboardService } from '@/services/dashboard.service';
import { ownerDashboardService } from '@/services/finance.service';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';

export default function Dashboard() {
  const { user, authProvider, hasAnyRole } = useAuth();
  const isOwnerView = hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats,
  });

  const { data: ownerData } = useQuery({
    queryKey: ['owner-dashboard'],
    queryFn: ownerDashboardService.getOwner,
    enabled: isOwnerView,
  });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <ErrorAlert
        title="Dashboard Unavailable"
        message={getApiErrorMessage(error, 'Failed to load operational metrics')}
        onRetry={() => void refetch()}
      />
    );
  }

  const masterCards = [
    { label: 'Active Products', value: data?.products ?? 0, visible: true },
    { label: 'Active Customers', value: data?.customers ?? 0, visible: hasAnyRole(['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']) },
    { label: 'Raw Materials', value: data?.raw_materials ?? 0, visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']) },
    { label: 'Packaging Materials', value: data?.packaging_materials ?? 0, visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']) },
    { label: 'Suppliers', value: data?.suppliers ?? 0, visible: hasAnyRole(['ADMIN', 'OWNER']) },
    { label: 'Active BOMs', value: data?.active_boms ?? 0, visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']) },
  ].filter((c) => c.visible);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-300/80">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Operations Overview
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Signed in as {user?.name} ({user?.roles.join(', ')})
            {authProvider === 'firebase' ? ' - Firebase Session Verified' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasAnyRole(['ADMIN', 'SALESMAN']) && (
            <Link
              to="/orders/new"
              className="px-3.5 py-2 rounded bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              + New Sales Order
            </Link>
          )}
          {hasAnyRole(['ADMIN', 'PRODUCTION']) && (
            <Link
              to="/production/new"
              className="px-3.5 py-2 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              + Production Run
            </Link>
          )}
          {isOwnerView && ownerData && (
            <Link to="/reconciliation">
              <Badge variant={ownerData.audit.healthy ? 'success' : 'danger'}>
                Audit: {ownerData.audit.overall_status}
              </Badge>
            </Link>
          )}
        </div>
      </div>

      {/* Role-Specific Operational Focus: Salesman */}
      {hasAnyRole(['SALESMAN']) && !isOwnerView && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-md border border-slate-300/80 p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pending Approval Orders
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {data?.pending_orders ?? 0}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Total orders submitted: {data?.total_orders ?? 0}
            </p>
          </div>
          <div className="bg-white rounded-md border border-slate-300/80 p-5 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">Mobile Order Entry</div>
              <p className="text-xs text-slate-600 mt-1">
                Select customer, enter packet quantities, review GST, and submit.
              </p>
            </div>
            <Link
              to="/orders/new"
              className="shrink-0 px-3.5 py-2 rounded bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              Create Order
            </Link>
          </div>
        </div>
      )}

      {/* Role-Specific Operational Focus: Production Supervisor */}
      {hasAnyRole(['PRODUCTION']) && !isOwnerView && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-md border border-slate-300/80 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Posted Runs</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{data?.production_runs_posted ?? 0}</div>
          </div>
          <div className="bg-white rounded-md border border-slate-300/80 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Good Output</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{data?.production_good_output ?? 0} pkts</div>
          </div>
          <div className="bg-white rounded-md border border-slate-300/80 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Variance Alerts</div>
            <div className="text-2xl font-bold text-amber-800 mt-1 tabular-nums">{data?.variance_alerts ?? 0}</div>
          </div>
          <div className="bg-white rounded-md border border-slate-300/80 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Avg Cost / Packet</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{formatCurrency(data?.avg_cost_per_packet ?? 0)}</div>
          </div>
        </div>
      )}

      {/* Owner / Admin / Accountant / Auditor Full Dashboard */}
      {isOwnerView && ownerData && (
        <>
          {/* 4-Metric Financial & Operational Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-md border border-slate-300/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Sales Today ({ownerData.sales.today_orders} Orders)
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                {formatCurrency(ownerData.sales.today_sales)}
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                Pending verification: {ownerData.sales.pending_approval} | Dispatch queue: {ownerData.sales.ready_for_dispatch}
              </div>
            </div>

            <div className="bg-white rounded-md border border-slate-300/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Outstanding Receivables
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                {formatCurrency(ownerData.receivables.total_outstanding)}
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                Collected: {formatCurrency(ownerData.receivables.total_collected)} | Overdue: {formatCurrency(ownerData.receivables.total_overdue)}
              </div>
            </div>

            <div className="bg-white rounded-md border border-slate-300/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Finished Goods & Output
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                {ownerData.inventory.finished_goods_on_hand} pkts
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                Produced: {ownerData.production.total_good_output} pkts | Avg Cost: {formatCurrency(ownerData.production.avg_cost_per_packet)}
              </div>
            </div>

            <div className="bg-white rounded-md border border-slate-300/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Variance & Stock Alerts
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                {ownerData.production.variance_alert_count} Variance Alerts
              </div>
              <div className="text-xs text-slate-600 mt-1.5">
                High severity: {ownerData.production.high_alerts} | Low stock items: {ownerData.inventory.low_stock_count}
              </div>
            </div>
          </div>

          {/* Pipeline & Receivables Ageing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card
              title="Order Fulfillment Queue"
              actions={
                <Link to="/orders" className="text-xs font-semibold text-brand-600 hover:underline">
                  View Orders
                </Link>
              }
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <div className="text-xl font-bold text-slate-900">{ownerData.sales.pending_approval}</div>
                  <div className="text-[11px] font-medium text-slate-600 mt-0.5">Pending Review</div>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <div className="text-xl font-bold text-slate-900">{ownerData.sales.approved_ready_for_invoice}</div>
                  <div className="text-[11px] font-medium text-slate-600 mt-0.5">Ready to Invoice</div>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <div className="text-xl font-bold text-slate-900">{ownerData.sales.ready_for_dispatch}</div>
                  <div className="text-[11px] font-medium text-slate-600 mt-0.5">Ready to Dispatch</div>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-200">
                  <div className="text-xl font-bold text-slate-900">{ownerData.sales.dispatched}</div>
                  <div className="text-[11px] font-medium text-slate-600 mt-0.5">Dispatched</div>
                </div>
              </div>
            </Card>

            <Card
              title="Receivable Ageing Breakdown"
              actions={
                <Link to="/receivables" className="text-xs font-semibold text-brand-600 hover:underline">
                  Open Ageing Report
                </Link>
              }
            >
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs tabular-nums">
                {[
                  { label: 'Current', val: ownerData.receivables.ageing_buckets.current },
                  { label: '1-30 Days', val: ownerData.receivables.ageing_buckets.days_1_30 },
                  { label: '31-60 Days', val: ownerData.receivables.ageing_buckets.days_31_60 },
                  { label: '61-90 Days', val: ownerData.receivables.ageing_buckets.days_61_90 },
                  { label: '90+ Days', val: ownerData.receivables.ageing_buckets.days_90_plus },
                ].map((b) => (
                  <div key={b.label} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <div className="text-slate-500 text-[11px]">{b.label}</div>
                    <div className="font-semibold text-slate-900 mt-1">{formatCurrency(b.val)}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Product Margins Table + Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card
              title="Product Costing and Gross Margin"
              noPadding
              actions={
                <Link to="/reports" className="text-xs font-semibold text-brand-600 hover:underline">
                  Costing Report
                </Link>
              }
            >
              {ownerData.production.product_margins.length === 0 ? (
                <div className="p-5 text-xs text-slate-500">
                  Post a production run to calculate batch cost per packet and margin.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left tabular-nums">
                    <thead className="bg-slate-100 border-b border-slate-200 text-[11px] uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-2">Product</th>
                        <th className="px-4 py-2 text-right">Cost / Pkt</th>
                        <th className="px-4 py-2 text-right">Selling</th>
                        <th className="px-4 py-2 text-right">Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {ownerData.production.product_margins.map((m) => (
                        <tr key={m.product_id}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">{m.product_name}</td>
                          <td className="px-4 py-2.5 text-right">{formatCurrency(m.cost_per_packet)}</td>
                          <td className="px-4 py-2.5 text-right">{formatCurrency(m.selling_price)}</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-emerald-800">
                            {formatCurrency(m.margin_per_packet)} ({m.margin_pct}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="space-y-4">
              <Card
                title="Production Variance Alerts"
                actions={
                  <Link to="/production" className="text-xs font-semibold text-brand-600 hover:underline">
                    Production Runs
                  </Link>
                }
              >
                {ownerData.production.variance_alerts.length === 0 ? (
                  <p className="text-xs text-slate-500">All posted batches are within tolerance.</p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {ownerData.production.variance_alerts.slice(0, 5).map((a, idx) => (
                      <Link
                        key={idx}
                        to={`/production/${a.production_run_id}`}
                        className="flex items-center justify-between py-2 hover:bg-slate-50 px-1 rounded text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{a.product_name}</span>{' '}
                          <span className="font-mono text-slate-500">({a.production_number})</span>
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

              <Card
                title="Low Stock Raw & Packaging Materials"
                actions={
                  <Link to="/inventory" className="text-xs font-semibold text-brand-600 hover:underline">
                    Stock Ledger
                  </Link>
                }
              >
                {ownerData.inventory.low_stock_items.length === 0 ? (
                  <p className="text-xs text-slate-500">All stocked materials are above reorder levels.</p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {ownerData.inventory.low_stock_items.map((item) => (
                      <div key={item.item_id} className="flex items-center justify-between py-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">{item.item_name}</div>
                          <div className="text-slate-500">Reorder threshold: {item.reorder_level}</div>
                        </div>
                        <span className="font-semibold text-red-700 tabular-nums">
                          {item.current_quantity} {item.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}

      {/* Master Reference Summary Strip */}
      <Card title="Master Data Directory Summary">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
          {masterCards.map((c) => (
            <div key={c.label} className="p-3 rounded bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{c.label}</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{c.value}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
