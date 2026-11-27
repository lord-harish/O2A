import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { InventoryBalance, OwnerDashboard, ProductionRun, SalesOrder } from '@/types';
import { useTheme } from '@/contexts/ThemeContext';
import { formatCurrency } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { ChartCard } from '@/components/ui/ChartCard';

/* --------------------------------------------------------------------------
 * 1. Sales Trend Chart (SVG bar + line with tooltip)
 * -------------------------------------------------------------------------- */
export function SalesTrendChart({
  items,
  totalLabel,
  subtitle,
}: {
  items: Record<string, unknown>[];
  totalLabel: string;
  subtitle?: string;
}) {
  const { isDark } = useTheme();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const map = new Map<string, { date: string; label: string; amount: number; count: number }>();
    for (const row of items) {
      const rawDate = String(row.invoice_date ?? row.date ?? '').slice(0, 10);
      if (!rawDate) continue;
      const amt = Number(row.grand_total ?? row.total_amount ?? 0) || 0;
      const prev = map.get(rawDate);
      if (prev) {
        prev.amount += amt;
        prev.count += 1;
      } else {
        const d = new Date(rawDate);
        const label = Number.isNaN(d.getTime())
          ? rawDate
          : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        map.set(rawDate, { date: rawDate, label, amount: amt, count: 1 });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);
  }, [items]);

  const maxVal = useMemo(
    () => Math.max(100, ...series.map((s) => s.amount)),
    [series]
  );

  const W = 560;
  const H = 200;
  const PAD_L = 54;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 28;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const linePath = useMemo(() => {
    if (series.length < 2) return '';
    return series
      .map((pt, i) => {
        const step = plotW / series.length;
        const x = PAD_L + i * step + step / 2;
        const y = PAD_T + plotH - (pt.amount / maxVal) * plotH;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [series, plotW, plotH, maxVal]);

  return (
    <ChartCard
      title="Sales Performance"
      subtitle={subtitle || 'Invoiced sales revenue over active period'}
      legend={[
        { label: 'Daily Sales', colorClass: 'bg-brand-600' },
        { label: 'Trendline', colorClass: 'bg-emerald-600' },
      ]}
      actions={
        <div className="text-right tabular-nums">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Period Total</div>
          <div className="text-sm font-bold text-slate-900">{totalLabel}</div>
        </div>
      }
    >
      {series.length === 0 ? (
        <div className="h-48 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded bg-slate-50/60 p-4">
          <p className="text-xs font-semibold text-slate-700">No posted invoice trend in selected range</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Approve sales orders and generate GST invoices to plot revenue series.
          </p>
        </div>
      ) : (
        <div className="relative">
          {hoveredIdx !== null && series[hoveredIdx] && (
            <div className="mb-2 flex items-center justify-between px-3 py-1.5 rounded bg-slate-100 border border-slate-200 text-xs tabular-nums">
              <span className="font-semibold text-slate-900">{series[hoveredIdx].label}</span>
              <span className="text-slate-600">
                {series[hoveredIdx].count} invoice(s) -{' '}
                <strong className="text-brand-600">{formatCurrency(series[hoveredIdx].amount)}</strong>
              </span>
            </div>
          )}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-48 overflow-visible select-none"
            role="img"
            aria-label="Sales performance trend chart"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = PAD_T + plotH * (1 - t);
              const val = Math.round(maxVal * t);
              return (
                <g key={t}>
                  <line
                    x1={PAD_L}
                    x2={W - PAD_R}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-[#25344b]"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={PAD_L - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                  </text>
                </g>
              );
            })}

            {series.map((pt, i) => {
              const step = plotW / series.length;
              const barW = Math.min(34, Math.max(10, step * 0.56));
              const x = PAD_L + i * step + (step - barW) / 2;
              const barH = Math.max(2, (pt.amount / maxVal) * plotH);
              const y = PAD_T + plotH - barH;
              const active = hoveredIdx === i;

              return (
                <g
                  key={pt.date}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={2}
                    fill={active ? (isDark ? '#60A5FA' : '#2B5282') : (isDark ? '#3B6BA5' : '#1E3A5F')}
                    opacity={active ? 1 : 0.88}
                  />
                  <text
                    x={x + barW / 2}
                    y={H - 8}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}

            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={isDark ? '#34D399' : '#059669'}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {series.map((pt, i) => {
              const step = plotW / series.length;
              const cx = PAD_L + i * step + step / 2;
              const cy = PAD_T + plotH - (pt.amount / maxVal) * plotH;
              return (
                <circle
                  key={`dot-${pt.date}`}
                  cx={cx}
                  cy={cy}
                  r={hoveredIdx === i ? 4 : 2.75}
                  fill={isDark ? '#34D399' : '#059669'}
                  stroke={isDark ? '#131c2b' : '#FFFFFF'}
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        </div>
      )}
    </ChartCard>
  );
}

/* --------------------------------------------------------------------------
 * 2. Order Pipeline Stage Panel
 * -------------------------------------------------------------------------- */
export function OrderPipelinePanel({
  orders,
  ownerSales,
}: {
  orders: SalesOrder[];
  ownerSales: OwnerDashboard['sales'];
}) {
  const counts = useMemo(() => {
    const draft = orders.filter((o) => o.status === 'DRAFT').length;
    const submitted = orders.filter((o) => o.status === 'SUBMITTED').length;
    const review = orders.filter((o) => o.status === 'UNDER_REVIEW').length;
    const approved = ownerSales.approved_ready_for_invoice;
    const invoiced = ownerSales.ready_for_dispatch;
    const dispatched = ownerSales.dispatched;
    return [
      { label: 'Draft', count: draft, bar: 'bg-slate-400' },
      { label: 'Submitted & Review', count: Math.max(submitted + review, ownerSales.pending_approval), bar: 'bg-amber-500' },
      { label: 'Approved (To Invoice)', count: approved, bar: 'bg-sky-600' },
      { label: 'Invoiced (To Dispatch)', count: invoiced, bar: 'bg-brand-600' },
      { label: 'Dispatched', count: dispatched, bar: 'bg-emerald-600' },
    ];
  }, [orders, ownerSales]);

  const maxCount = Math.max(1, ...counts.map((c) => c.count));

  return (
    <ChartCard
      title="Order Pipeline"
      subtitle="Live fulfillment funnel across workflow stages"
      actions={
        <Link to="/orders" className="text-xs font-semibold text-brand-600 hover:underline">
          View Orders
        </Link>
      }
    >
      <div className="space-y-3.5 tabular-nums">
        {counts.map((stage) => {
          const pct = Math.round((stage.count / maxCount) * 100);
          return (
            <div key={stage.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{stage.label}</span>
                <span className="font-bold text-slate-900">{stage.count}</span>
              </div>
              <div className="h-2 w-full rounded bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded ${stage.bar} transition-all duration-300`}
                  style={{ width: `${Math.max(stage.count > 0 ? 6 : 0, pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ChartCard>
  );
}

/* --------------------------------------------------------------------------
 * 3. Production Output & Planned vs Actual Material Consumption
 * -------------------------------------------------------------------------- */
export function ProductionPerformanceChart({
  runs,
  totals,
}: {
  runs: ProductionRun[];
  totals: OwnerDashboard['production'];
}) {
  const latestRun = useMemo(
    () => runs.find((r) => r.status === 'POSTED') ?? runs[0] ?? null,
    [runs]
  );

  const outputYieldPct =
    latestRun && latestRun.planned_output > 0
      ? Math.round((latestRun.actual_good_output / latestRun.planned_output) * 100)
      : totals.total_good_output + totals.total_wastage > 0
      ? Math.round(
          (totals.total_good_output / (totals.total_good_output + totals.total_wastage)) * 100
        )
      : 0;

  return (
    <ChartCard
      title="Production Output & Planned vs Actual"
      subtitle={
        latestRun
          ? `Latest batch: ${latestRun.production_number} (${latestRun.product_name})`
          : 'Batch yield & BOM material consumption comparison'
      }
      legend={[
        { label: 'Planned BOM', colorClass: 'bg-slate-400' },
        { label: 'Actual Used', colorClass: 'bg-brand-600' },
        { label: 'Over Variance', colorClass: 'bg-amber-500' },
      ]}
      actions={
        <Link to="/production" className="text-xs font-semibold text-brand-600 hover:underline">
          All Runs
        </Link>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start tabular-nums">
        {/* Left: Output Metrics + Yield Bar */}
        <div className="md:col-span-5 space-y-3 bg-slate-50 rounded-md border border-slate-200 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {latestRun ? 'Batch Yield Performance' : 'Cumulative Output'}
            </span>
            <Badge variant={latestRun?.yield_flagged ? 'warning' : 'success'} dot>
              {outputYieldPct}% Yield
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <div className="text-slate-500">Planned</div>
              <div className="text-base font-bold text-slate-900">
                {latestRun ? `${latestRun.planned_output} ${latestRun.output_unit}` : `${totals.total_good_output + totals.total_wastage} pkts`}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Actual Good</div>
              <div className="text-base font-bold text-emerald-700">
                {latestRun ? `${latestRun.actual_good_output} ${latestRun.output_unit}` : `${totals.total_good_output} pkts`}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Variance</div>
              <div className={`text-sm font-semibold ${latestRun?.yield_flagged ? 'text-amber-700' : 'text-slate-800'}`}>
                {latestRun
                  ? `${latestRun.yield_variance_pct > 0 ? '+' : ''}${latestRun.yield_variance_pct}%`
                  : `${totals.total_wastage} wasted`}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Avg Cost / Pkt</div>
              <div className="text-sm font-semibold text-brand-600">
                {formatCurrency(latestRun?.cost_per_packet ?? totals.avg_cost_per_packet)}
              </div>
            </div>
          </div>

          <div className="pt-2">
            <div className="h-2.5 w-full rounded bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded ${outputYieldPct >= 95 ? 'bg-emerald-600' : 'bg-brand-600'}`}
                style={{ width: `${Math.min(100, Math.max(0, outputYieldPct))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Material Consumption Planned vs Actual */}
        <div className="md:col-span-7 space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Material Consumption (Planned vs Actual)
          </div>
          {!latestRun || latestRun.consumptions.length === 0 ? (
            <div className="p-4 border border-dashed border-slate-200 rounded bg-slate-50/60 text-xs text-slate-500">
              Post a production run to compare BOM planned quantities against actual material consumption.
            </div>
          ) : (
            <div className="space-y-3">
              {latestRun.consumptions.slice(0, 5).map((c) => {
                const maxQ = Math.max(0.01, c.planned_quantity, c.total_consumed);
                const planW = (c.planned_quantity / maxQ) * 100;
                const actW = (c.total_consumed / maxQ) * 100;
                return (
                  <div key={c.id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{c.material_name}</span>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="text-slate-500">
                          Plan {c.planned_quantity} {c.unit}
                        </span>
                        <span className="font-semibold text-slate-900">
                          Actual {c.total_consumed} {c.unit}
                        </span>
                        <Badge variant={c.is_flagged ? 'warning' : 'default'}>
                          {c.variance_percentage > 0 ? `+${c.variance_percentage}%` : `${c.variance_percentage}%`}
                        </Badge>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-full bg-slate-100 rounded overflow-hidden">
                        <div className="h-full bg-slate-400 rounded" style={{ width: `${planW}%` }} />
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded overflow-hidden">
                        <div
                          className={`h-full rounded ${c.is_flagged ? 'bg-amber-500' : 'bg-brand-600'}`}
                          style={{ width: `${actW}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ChartCard>
  );
}

/* --------------------------------------------------------------------------
 * 4. Inventory Health Visualizer
 * -------------------------------------------------------------------------- */
export function InventoryHealthPanel({
  balances,
  valuation,
}: {
  balances: InventoryBalance[];
  valuation: OwnerDashboard['inventory']['valuation'];
}) {
  const counts = useMemo(() => {
    let healthy = 0;
    let low = 0;
    let critical = 0;
    for (const b of balances) {
      if (b.current_quantity <= 0) critical += 1;
      else if (b.is_low_stock) low += 1;
      else healthy += 1;
    }
    return { healthy, low, critical };
  }, [balances]);

  const sortedBalances = useMemo(
    () =>
      [...balances]
        .sort((a, b) => Number(b.is_low_stock) - Number(a.is_low_stock))
        .slice(0, 6),
    [balances]
  );

  return (
    <ChartCard
      title="Inventory Health"
      subtitle="Live stock positions against reorder thresholds"
      actions={
        <Link to="/inventory" className="text-xs font-semibold text-brand-600 hover:underline">
          Stock Ledger
        </Link>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
          <span>Inventory Valuation: <strong>{formatCurrency(valuation.total)}</strong></span>
          <span>
            RM {formatCurrency(valuation.raw_materials)} | Pkg {formatCurrency(valuation.packaging)} | FG {formatCurrency(valuation.finished_goods)}
          </span>
        </div>
      }
    >
      <div className="space-y-4 tabular-nums">
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200">
            <div className="text-base font-bold text-emerald-800">{counts.healthy}</div>
            <div className="text-[11px] font-medium text-emerald-700">Healthy</div>
          </div>
          <div className="p-2.5 rounded bg-amber-50 border border-amber-200">
            <div className="text-base font-bold text-amber-800">{counts.low}</div>
            <div className="text-[11px] font-medium text-amber-700">Low Stock</div>
          </div>
          <div className="p-2.5 rounded bg-red-50 border border-red-200">
            <div className="text-base font-bold text-red-800">{counts.critical}</div>
            <div className="text-[11px] font-medium text-red-700">Critical / Zero</div>
          </div>
        </div>

        {sortedBalances.length === 0 ? (
          <p className="text-xs text-slate-500">No inventory balances recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {sortedBalances.map((item) => (
              <div key={`${item.item_type}-${item.item_id}`} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{item.item_name}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {item.item_code} · Reorder {item.reorder_level} {item.display_unit}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-semibold text-slate-900">
                    {item.display_quantity} {item.display_unit}
                  </span>
                  <Badge
                    variant={
                      item.current_quantity <= 0
                        ? 'danger'
                        : item.is_low_stock
                        ? 'warning'
                        : 'success'
                    }
                    dot
                  >
                    {item.current_quantity <= 0
                      ? 'Critical'
                      : item.is_low_stock
                      ? 'Low'
                      : 'Healthy'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ChartCard>
  );
}

/* --------------------------------------------------------------------------
 * 5. Receivables Ageing Stacked Distribution + Top Debtors
 * -------------------------------------------------------------------------- */
export function ReceivablesAgeingPanel({
  receivables,
}: {
  receivables: OwnerDashboard['receivables'];
}) {
  const buckets = [
    { key: 'current', label: 'Current', val: receivables.ageing_buckets.current, bar: 'bg-emerald-600' },
    { key: 'days_1_30', label: '1-30 Days', val: receivables.ageing_buckets.days_1_30, bar: 'bg-sky-600' },
    { key: 'days_31_60', label: '31-60 Days', val: receivables.ageing_buckets.days_31_60, bar: 'bg-amber-500' },
    { key: 'days_61_90', label: '61-90 Days', val: receivables.ageing_buckets.days_61_90, bar: 'bg-orange-600' },
    { key: 'days_90_plus', label: '90+ Days', val: receivables.ageing_buckets.days_90_plus, bar: 'bg-red-600' },
  ];

  const total = Math.max(0.01, receivables.ageing_buckets.total || receivables.total_outstanding);

  return (
    <ChartCard
      title="Receivables Ageing & Collections"
      subtitle={`Collected: ${formatCurrency(receivables.total_collected)} | Overdue: ${formatCurrency(receivables.total_overdue)}`}
      actions={
        <Link to="/receivables" className="text-xs font-semibold text-brand-600 hover:underline">
          Open Ageing Report
        </Link>
      }
    >
      <div className="space-y-4 tabular-nums">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Outstanding
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">
              {formatCurrency(receivables.total_outstanding)}
            </div>
          </div>
          {receivables.total_overdue > 0 && (
            <Badge variant="danger" dot>
              {formatCurrency(receivables.total_overdue)} Overdue
            </Badge>
          )}
        </div>

        {/* Stacked Distribution Bar */}
        <div className="h-3 w-full rounded bg-slate-100 overflow-hidden flex">
          {buckets.map((b) => {
            const pct = (b.val / total) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={b.key}
                className={`${b.bar} h-full border-r border-white last:border-r-0`}
                style={{ width: `${pct}%` }}
                title={`${b.label}: ${formatCurrency(b.val)}`}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          {buckets.map((b) => (
            <div key={b.key} className="p-2 rounded bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className={`w-2 h-2 rounded-sm shrink-0 ${b.bar}`} />
                <span className="truncate">{b.label}</span>
              </div>
              <div className="font-semibold text-slate-900 mt-1">{formatCurrency(b.val)}</div>
            </div>
          ))}
        </div>

        {receivables.top_customers.length > 0 && (
          <div className="pt-2 border-t border-slate-200">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Top Outstanding Customers
            </div>
            <div className="space-y-1.5 text-xs">
              {receivables.top_customers.slice(0, 4).map((c) => (
                <div key={c.customer_id} className="flex items-center justify-between gap-2">
                  <Link
                    to={`/customers/${c.customer_id}/statement`}
                    className="font-medium text-slate-800 hover:text-brand-600 hover:underline truncate"
                  >
                    {c.customer_name}
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    {c.overdue_total > 0 && (
                      <span className="text-[11px] text-red-700 font-medium">
                        {formatCurrency(c.overdue_total)} overdue
                      </span>
                    )}
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(c.outstanding_total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ChartCard>
  );
}
