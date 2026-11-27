import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { auditLogService, dashboardService } from '@/services/dashboard.service';
import { financeReportService, ownerDashboardService } from '@/services/finance.service';
import { inventoryService, productionService } from '@/services/production.service';
import { orderService } from '@/services/sales.service';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { AlertPanel } from '@/components/dashboard/AlertPanel';
import {
  InventoryHealthPanel,
  OrderPipelinePanel,
  ProductionPerformanceChart,
  ReceivablesAgeingPanel,
  SalesTrendChart,
} from '@/components/dashboard/Charts';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  AlertTriangleIcon,
  CreditCardIcon,
  DownloadIcon,
  FactoryIcon,
  LayersIcon,
  PlusIcon,
  RefreshIcon,
  ShoppingBagIcon,
} from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

type RangePreset = '7d' | '30d' | 'all';

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function Dashboard() {
  const { user, authProvider, hasAnyRole } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const isOwnerView = hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']);
  const isProdView = hasAnyRole(['PRODUCTION', 'ADMIN', 'OWNER']);
  const [range, setRange] = useState<RangePreset>('30d');
  const [exporting, setExporting] = useState(false);

  const dateParams = useMemo(() => {
    if (range === '7d') return { date_from: isoDateDaysAgo(7) };
    if (range === '30d') return { date_from: isoDateDaysAgo(30) };
    return {};
  }, [range]);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats,
  });

  const { data: ownerData } = useQuery({
    queryKey: ['owner-dashboard'],
    queryFn: ownerDashboardService.getOwner,
    enabled: isOwnerView,
  });

  const { data: salesRegister } = useQuery({
    queryKey: ['dash-sales-register', range],
    queryFn: () => financeReportService.getSalesRegister(dateParams),
    enabled: isOwnerView,
  });

  const { data: ordersData } = useQuery({
    queryKey: ['dash-orders'],
    queryFn: () => orderService.getAll({ page: 1, page_size: 100 }),
  });

  const { data: runsData } = useQuery({
    queryKey: ['dash-production-runs'],
    queryFn: () => productionService.getAll({ page: 1, page_size: 10 }),
    enabled: isOwnerView || isProdView,
  });

  const { data: balancesData } = useQuery({
    queryKey: ['dash-inventory-balances'],
    queryFn: () => inventoryService.getBalances(),
    enabled: isOwnerView || isProdView,
  });

  const { data: auditData } = useQuery({
    queryKey: ['dash-audit-logs'],
    queryFn: () => auditLogService.getAll({ page: 1, page_size: 8 }),
    enabled: isOwnerView,
  });

  const handleRefreshAll = async () => {
    await queryClient.invalidateQueries();
    await refetch();
    toast.success('Dashboard metrics refreshed');
  };

  const handleExportOverview = async () => {
    try {
      setExporting(true);
      await financeReportService.downloadReport('sales', 'csv', 'o2a-sales-overview', dateParams);
      toast.success('Exported sales register CSV');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Export failed'));
    } finally {
      setExporting(false);
    }
  };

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

  const orders = ordersData?.items ?? [];
  const runs = runsData?.items ?? [];
  const balances = balancesData ?? [];
  const auditLogs = auditData?.items ?? [];
  const salesItems = salesRegister?.items ?? [];
  const salesSummaryTotal =
    Number(salesRegister?.summary?.gross_sales ?? salesRegister?.summary?.total_sales ?? 0) ||
    salesItems.reduce((acc, row) => acc + (Number(row.grand_total ?? 0) || 0), 0);

  const firstName = user?.name?.split(' ')[0] || user?.name || 'Operator';

  const masterCards = [
    { label: 'Active Products', value: data?.products ?? 0, to: '/products', visible: true },
    {
      label: 'Active Customers',
      value: data?.customers ?? 0,
      to: '/customers',
      visible: hasAnyRole(['ADMIN', 'SALESMAN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']),
    },
    {
      label: 'Raw Materials',
      value: data?.raw_materials ?? 0,
      to: '/raw-materials',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']),
    },
    {
      label: 'Packaging Materials',
      value: data?.packaging_materials ?? 0,
      to: '/packaging-materials',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']),
    },
    { label: 'Suppliers', value: data?.suppliers ?? 0, to: '/suppliers', visible: hasAnyRole(['ADMIN', 'OWNER']) },
    {
      label: 'Active BOMs',
      value: data?.active_boms ?? 0,
      to: '/bom',
      visible: hasAnyRole(['ADMIN', 'PRODUCTION', 'OWNER']),
    },
  ].filter((c) => c.visible);

  return (
    <div className="space-y-7">
      {/* Greeting & Executive Control Bar */}
      <header className="o2a-command-panel bg-white rounded-2xl border border-slate-200/90 shadow-[0_8px_28px_rgba(15,23,42,0.06)] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900 tracking-[-0.025em]">
              {getGreeting()}, {firstName}
            </h1>
            {isOwnerView && ownerData && (
              <Link to="/reconciliation">
                <Badge variant={ownerData.audit.healthy ? 'success' : 'danger'} dot>
                  Ledger: {ownerData.audit.overall_status}
                </Badge>
              </Link>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-1.5">
            Business overview · {user?.roles.join(', ')}
            {authProvider === 'firebase' ? ' · Authenticated via Firebase' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwnerView && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs shadow-inner">
              {(
                [
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: 'all', label: 'All' },
                ] as { id: RangePreset; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors ${
                    range === opt.id
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void handleRefreshAll()}>
            <RefreshIcon className="w-3.5 h-3.5" />
            Refresh
          </Button>

          {isOwnerView && (
            <Button size="sm" variant="secondary" loading={exporting} onClick={() => void handleExportOverview()}>
              <DownloadIcon className="w-3.5 h-3.5" />
              Export
            </Button>
          )}

          {hasAnyRole(['ADMIN', 'SALESMAN']) && (
            <Link
              to="/orders/new"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-[0_1px_2px_rgba(7,29,70,0.18)] transition-colors"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              New Order
            </Link>
          )}

          {hasAnyRole(['ADMIN', 'PRODUCTION']) && (
            <Link
              to="/production/new"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Production Run
            </Link>
          )}
        </div>
      </header>

      {/* Salesman Role View */}
      {hasAnyRole(['SALESMAN']) && !isOwnerView && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MetricCard
              label="Total Submitted Orders"
              value={data?.total_orders ?? orders.length}
              context="Active sales orders assigned to your territory"
              tone="brand"
              icon={<ShoppingBagIcon className="w-4 h-4" />}
              to="/orders"
            />
            <MetricCard
              label="Pending Review"
              value={data?.pending_orders ?? 0}
              context="Awaiting inventory check and admin approval"
              tone="warning"
              icon={<AlertTriangleIcon className="w-4 h-4" />}
              to="/orders"
            />
            <MetricCard
              label="Active Product Catalog"
              value={data?.products ?? 0}
              context="Available SKUs ready for order capture"
              tone="success"
              icon={<LayersIcon className="w-4 h-4" />}
              to="/products"
            />
          </div>

          <Card
            title="Recent Customer Orders"
            subtitle="Track order verification, invoice posting, and dispatch status"
            noPadding
            actions={
              <Link
                to="/orders/new"
                className="px-3 py-1.5 rounded bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                + Quick Order
              </Link>
            }
          >
            {orders.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">No orders captured yet. Start a new customer order.</div>
            ) : (
              <div className="divide-y divide-slate-200">
                {orders.slice(0, 6).map((o) => (
                  <Link
                    key={o.id}
                    to={`/orders/${o.id}`}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 text-xs tabular-nums"
                  >
                    <div>
                      <span className="font-mono font-semibold text-brand-600">{o.order_number}</span>
                      <span className="ml-2 font-semibold text-slate-900">{o.customer_name}</span>
                      <div className="text-slate-500 mt-0.5">{formatDate(o.order_date)}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-900">{formatCurrency(o.grand_total)}</span>
                      <OrderStatusBadge status={o.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Production Supervisor Role View */}
      {hasAnyRole(['PRODUCTION']) && !isOwnerView && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label="Posted Runs"
              value={data?.production_runs_posted ?? 0}
              context="Completed manufacturing batches"
              tone="brand"
              icon={<FactoryIcon className="w-4 h-4" />}
              to="/production"
            />
            <MetricCard
              label="Good Output"
              value={`${data?.production_good_output ?? 0} pkts`}
              context="Finished packets transferred to stock"
              tone="success"
              icon={<LayersIcon className="w-4 h-4" />}
              to="/stock"
            />
            <MetricCard
              label="Variance Alerts"
              value={data?.variance_alerts ?? 0}
              context="Material or yield threshold deviations"
              tone={(data?.variance_alerts ?? 0) > 0 ? 'warning' : 'success'}
              icon={<AlertTriangleIcon className="w-4 h-4" />}
              to="/production"
            />
            <MetricCard
              label="Avg Cost / Packet"
              value={formatCurrency(data?.avg_cost_per_packet ?? 0)}
              context="Weighted average batch cost"
              tone="neutral"
              icon={<CreditCardIcon className="w-4 h-4" />}
              to="/reports"
            />
          </div>

          <ProductionPerformanceChart
            runs={runs}
            totals={{
              today_production_runs: 0,
              today_good_output: 0,
              total_runs_posted: data?.production_runs_posted ?? 0,
              total_good_output: data?.production_good_output ?? 0,
              total_wastage: data?.production_wastage ?? 0,
              avg_cost_per_packet: data?.avg_cost_per_packet ?? 0,
              variance_alert_count: data?.variance_alerts ?? 0,
              high_alerts: 0,
              medium_alerts: 0,
              variance_alerts: [],
              product_margins: [],
            }}
          />

          <InventoryHealthPanel
            balances={balances}
            valuation={{ raw_materials: 0, packaging: 0, finished_goods: 0, total: 0 }}
          />
        </div>
      )}

      {/* Executive / Owner / Admin / Accountant / Auditor Full Dashboard */}
      {isOwnerView && ownerData && (
        <>
          {/* KPI Strip */}
          <section className="space-y-3">
            <SectionHeader title="Key Performance Indicators" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Sales Revenue"
                value={formatCurrency(salesSummaryTotal || ownerData.sales.today_sales)}
                delta={`${ownerData.sales.posted_invoices_total} Invoices`}
                deltaTone="positive"
                context={`Today: ${formatCurrency(ownerData.sales.today_sales)} (${ownerData.sales.today_orders} orders)`}
                tone="brand"
                icon={<ShoppingBagIcon className="w-4 h-4" />}
                to="/invoices"
                footer={
                  <>
                    <span>Pending Review: {ownerData.sales.pending_approval}</span>
                    <span>Dispatch Queue: {ownerData.sales.ready_for_dispatch}</span>
                  </>
                }
              />

              <MetricCard
                label="Outstanding Receivables"
                value={formatCurrency(ownerData.receivables.total_outstanding)}
                delta={
                  ownerData.receivables.total_overdue > 0
                    ? `${formatCurrency(ownerData.receivables.total_overdue)} Overdue`
                    : 'Current'
                }
                deltaTone={ownerData.receivables.total_overdue > 0 ? 'negative' : 'positive'}
                context={`Collected: ${formatCurrency(ownerData.receivables.total_collected)}`}
                tone={ownerData.receivables.total_overdue > 0 ? 'warning' : 'success'}
                icon={<CreditCardIcon className="w-4 h-4" />}
                to="/receivables"
                footer={
                  <>
                    <span>Today: {formatCurrency(ownerData.receivables.today_collections)}</span>
                    <span>View Ageing</span>
                  </>
                }
              />

              <MetricCard
                label="Production & Stock"
                value={`${ownerData.production.total_good_output} pkts`}
                delta={`${ownerData.production.total_runs_posted} Runs`}
                deltaTone="neutral"
                context={`Finished Goods on Hand: ${ownerData.inventory.finished_goods_on_hand} pkts`}
                tone="success"
                icon={<FactoryIcon className="w-4 h-4" />}
                to="/production"
                footer={
                  <>
                    <span>Avg Cost: {formatCurrency(ownerData.production.avg_cost_per_packet)}</span>
                    <span>Wastage: {ownerData.production.total_wastage}</span>
                  </>
                }
              />

              <MetricCard
                label="Stock & Variance Alerts"
                value={ownerData.inventory.low_stock_count + ownerData.production.variance_alert_count}
                delta={
                  ownerData.production.high_alerts > 0
                    ? `${ownerData.production.high_alerts} Critical`
                    : 'Monitored'
                }
                deltaTone={
                  ownerData.inventory.low_stock_count + ownerData.production.variance_alert_count > 0
                    ? 'negative'
                    : 'positive'
                }
                context={`${ownerData.inventory.low_stock_count} low stock items · ${ownerData.production.variance_alert_count} batch variance alerts`}
                tone={
                  ownerData.inventory.low_stock_count + ownerData.production.variance_alert_count > 0
                    ? 'danger'
                    : 'success'
                }
                icon={<AlertTriangleIcon className="w-4 h-4" />}
                to="/inventory"
                footer={
                  <>
                    <span>Valuation: {formatCurrency(ownerData.inventory.valuation.total)}</span>
                    <span>Inspect Stock</span>
                  </>
                }
              />
            </div>
          </section>

          {/* Business Overview: Sales Performance + Order Pipeline */}
          <section className="space-y-3">
            <SectionHeader title="Business Overview" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <SalesTrendChart
                  items={salesItems}
                  totalLabel={formatCurrency(salesSummaryTotal)}
                  subtitle={`Invoiced revenue trend (${range === 'all' ? 'All recorded periods' : range === '7d' ? 'Last 7 days' : 'Last 30 days'})`}
                />
              </div>
              <OrderPipelinePanel orders={orders} ownerSales={ownerData.sales} />
            </div>
          </section>

          {/* Manufacturing & Product Costing */}
          <section className="space-y-3">
            <SectionHeader title="Manufacturing & Costing" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <ProductionPerformanceChart runs={runs} totals={ownerData.production} />
              </div>

              <Card
                title="Unit Costing & Margin"
                subtitle="Latest posted batch per SKU"
                noPadding
                actions={
                  <Link to="/reports" className="text-xs font-semibold text-brand-600 hover:underline">
                    Cost Report
                  </Link>
                }
              >
                {ownerData.production.product_margins.length === 0 ? (
                  <div className="p-5 text-xs text-slate-500">
                    Post a production run to compute batch cost per packet and margin.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left tabular-nums">
                      <thead className="bg-slate-100/90 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-600">
                        <tr>
                          <th className="px-4 py-2">SKU</th>
                          <th className="px-3 py-2 text-right">Cost</th>
                          <th className="px-3 py-2 text-right">Sell</th>
                          <th className="px-4 py-2 text-right">Margin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {ownerData.production.product_margins.map((m) => (
                          <tr key={m.product_id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-semibold text-slate-900">{m.product_name}</td>
                            <td className="px-3 py-2.5 text-right">{formatCurrency(m.cost_per_packet)}</td>
                            <td className="px-3 py-2.5 text-right">{formatCurrency(m.selling_price)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                              {m.margin_pct}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          </section>

          {/* Inventory & Receivables */}
          <section className="space-y-3">
            <SectionHeader title="Inventory & Receivables" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <InventoryHealthPanel balances={balances} valuation={ownerData.inventory.valuation} />
              <ReceivablesAgeingPanel receivables={ownerData.receivables} />
            </div>
          </section>

          {/* Alerts & Operational Activity Feed */}
          <section className="space-y-3">
            <SectionHeader title="Alerts & Audit Activity" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <AlertPanel ownerData={ownerData} />
              <ActivityFeed logs={auditLogs} />
            </div>
          </section>
        </>
      )}

      {/* Master Reference Strip */}
      <Card
        title="Master Data Directory"
        subtitle="Active operational catalog counts"
        icon={<LayersIcon className="w-4 h-4" />}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
          {masterCards.map((c) => (
            <Link
              key={c.label}
              to={c.to}
              className="p-3 rounded bg-slate-50 border border-slate-200 hover:border-brand-300 transition-colors block"
            >
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {c.label}
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">{c.value}</div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
