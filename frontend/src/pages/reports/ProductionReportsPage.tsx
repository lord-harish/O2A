import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { reportService } from '@/services/production.service';
import { financeReportService } from '@/services/finance.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FilterBar } from '@/components/ui/FilterBar';
import { DownloadIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { ReportSkeleton } from '@/components/ui/Skeleton';

type ReportTab =
  | 'sales'
  | 'gst'
  | 'purchases'
  | 'stock'
  | 'production'
  | 'variance'
  | 'cost'
  | 'payments';

export default function ProductionReportsPage() {
  const toast = useToast();
  const { hasAnyRole } = useAuth();
  const canFinanceReports = hasAnyRole(['ADMIN', 'ACCOUNTANT', 'OWNER', 'AUDITOR']);

  const [tab, setTab] = useState<ReportTab>(canFinanceReports ? 'sales' : 'production');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const dateParams = {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  };

  const salesQ = useQuery({
    queryKey: ['rpt-sales', dateFrom, dateTo],
    queryFn: () => financeReportService.getSalesRegister(dateParams),
    enabled: canFinanceReports && tab === 'sales',
  });
  const gstQ = useQuery({
    queryKey: ['rpt-gst', dateFrom, dateTo],
    queryFn: () => financeReportService.getGstOutward(dateParams),
    enabled: canFinanceReports && tab === 'gst',
  });
  const purQ = useQuery({
    queryKey: ['rpt-purchases', dateFrom, dateTo],
    queryFn: () => financeReportService.getPurchasesRegister(dateParams),
    enabled: tab === 'purchases',
  });
  const stkQ = useQuery({
    queryKey: ['rpt-stock', dateFrom, dateTo],
    queryFn: () => reportService.getStockReport(dateParams),
    enabled: tab === 'stock',
  });
  const prodQ = useQuery({
    queryKey: ['rpt-production', dateFrom, dateTo],
    queryFn: () => reportService.getProductionReport(dateParams),
    enabled: tab === 'production',
  });
  const varQ = useQuery({
    queryKey: ['rpt-variance', dateFrom, dateTo, flaggedOnly],
    queryFn: () => reportService.getVarianceReport({ ...dateParams, flagged_only: flaggedOnly }),
    enabled: tab === 'variance',
  });
  const costQ = useQuery({
    queryKey: ['rpt-cost', dateFrom, dateTo],
    queryFn: () => reportService.getCostReport(dateParams),
    enabled: tab === 'cost',
  });
  const payQ = useQuery({
    queryKey: ['rpt-payments', dateFrom, dateTo],
    queryFn: () => financeReportService.getPaymentsReport(dateParams),
    enabled: canFinanceReports && tab === 'payments',
  });

  const exportMap: Record<ReportTab, { path: string; base: string }> = {
    sales: { path: 'sales', base: 'sales-register' },
    gst: { path: 'gst/outward', base: 'gst-outward-supplies' },
    purchases: { path: 'purchases', base: 'purchase-register' },
    stock: { path: 'stock', base: 'stock-summary' },
    production: { path: 'production', base: 'production-report' },
    variance: { path: 'variance', base: 'variance-report' },
    cost: { path: 'cost', base: 'cost-report' },
    payments: { path: 'payments', base: 'payments-report' },
  };

  const handleExport = async (fmt: 'csv' | 'xlsx' | 'pdf') => {
    const spec = exportMap[tab];
    await financeReportService.downloadReport(spec.path, fmt, spec.base, {
      ...dateParams,
      ...(tab === 'variance' ? { flagged_only: flaggedOnly } : {}),
    });
    toast.success(`Downloaded ${spec.base}.${fmt}`);
  };

  const tabs: { id: ReportTab; label: string; financeOnly?: boolean }[] = [
    { id: 'sales', label: 'Sales Register', financeOnly: true },
    { id: 'gst', label: 'GST Outward', financeOnly: true },
    { id: 'purchases', label: 'Purchases' },
    { id: 'stock', label: 'Stock Summary' },
    { id: 'production', label: 'Production' },
    { id: 'variance', label: 'Variance' },
    { id: 'cost', label: 'Costing & Margin' },
    { id: 'payments', label: 'Payments', financeOnly: true },
  ].filter((t) => !t.financeOnly || canFinanceReports) as { id: ReportTab; label: string }[];

  const isLoading =
    salesQ.isLoading ||
    gstQ.isLoading ||
    purQ.isLoading ||
    stkQ.isLoading ||
    prodQ.isLoading ||
    varQ.isLoading ||
    costQ.isLoading ||
    payQ.isLoading;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operational and Audit Reports"
        subtitle="Single-source Sales, GST, Purchases, Stock, Production, Costing, and Collections exports"
        breadcrumbs={[{ label: 'Reports' }, { label: tabs.find((t) => t.id === tab)?.label || 'Export Center' }]}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => void handleExport('csv')}>
              <DownloadIcon className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void handleExport('xlsx')}>
              <DownloadIcon className="w-3.5 h-3.5" /> Excel (.xlsx)
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void handleExport('pdf')}>
              <DownloadIcon className="w-3.5 h-3.5" /> PDF
            </Button>
            {canFinanceReports && (
              <Button
                size="sm"
                onClick={() => {
                  const now = new Date();
                  void financeReportService.downloadAuditPackageZip(now.getFullYear(), now.getMonth() + 1);
                }}
              >
                <DownloadIcon className="w-3.5 h-3.5" /> Monthly ZIP
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5 border-b border-slate-300/80 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-wide transition-colors ${
              tab === t.id
                ? 'bg-brand-600 text-white'
                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <FilterBar label="Period">
        <div className="w-40">
          <Input label="Date From" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div className="w-40">
          <Input label="Date To" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        {tab === 'variance' && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="rounded border-slate-300 text-brand-600"
            />
            Flagged Variances Only
          </label>
        )}
      </FilterBar>

      {isLoading ? (
        <ReportSkeleton />
      ) : (
        <div className="space-y-4">
          {tab === 'sales' && salesQ.data && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <MetricCard label="Line Items" value={salesQ.data.summary.line_count} tone="neutral" />
                <MetricCard label="Taxable Value" value={formatCurrency(salesQ.data.summary.taxable_value)} tone="neutral" />
                <MetricCard label="Total GST" value={formatCurrency(salesQ.data.summary.total_gst)} tone="brand" />
                <MetricCard label="Gross Sales" value={formatCurrency(salesQ.data.summary.gross_total)} tone="success" />
              </div>
              <Card noPadding>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left tabular-nums">
                    <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">Invoice</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Customer</th>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5 text-right">Qty</th>
                        <th className="px-4 py-2.5 text-right">Taxable</th>
                        <th className="px-4 py-2.5 text-right">GST</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-4 py-2.5">Pay Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {salesQ.data.items.map((r: Record<string, unknown>, i: number) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono font-medium text-brand-600">{String(r.invoice_number)}</td>
                          <td className="px-4 py-2.5">{String(r.invoice_date)}</td>
                          <td className="px-4 py-2.5">{String(r.customer_name)}</td>
                          <td className="px-4 py-2.5">{String(r.product_name)}</td>
                          <td className="px-4 py-2.5 text-right">{Number(r.quantity)}</td>
                          <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.taxable_value))}</td>
                          <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.cgst) + Number(r.sgst) + Number(r.igst))}</td>
                          <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(Number(r.total))}</td>
                          <td className="px-4 py-2.5"><Badge variant="info" dot>{String(r.payment_status)}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          {tab === 'gst' && gstQ.data && (
            <Card noPadding>
              <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 text-xs font-medium text-slate-700">
                {gstQ.data.disclaimer}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs bg-slate-50 p-4 border-b border-slate-200 tabular-nums">
                <div>Invoices: <strong>{gstQ.data.summary.invoice_count}</strong></div>
                <div>Taxable: <strong>{formatCurrency(gstQ.data.summary.taxable_sales)}</strong></div>
                <div>CGST: <strong>{formatCurrency(gstQ.data.summary.cgst)}</strong></div>
                <div>SGST: <strong>{formatCurrency(gstQ.data.summary.sgst)}</strong></div>
                <div>IGST: <strong>{formatCurrency(gstQ.data.summary.igst)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Invoice</th>
                      <th className="px-4 py-2.5">Customer</th>
                      <th className="px-4 py-2.5">GSTIN</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Place of Supply</th>
                      <th className="px-4 py-2.5 text-right">Taxable</th>
                      <th className="px-4 py-2.5 text-right">CGST</th>
                      <th className="px-4 py-2.5 text-right">SGST</th>
                      <th className="px-4 py-2.5 text-right">IGST</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {gstQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium">{String(r.invoice_number)}</td>
                        <td className="px-4 py-2.5">{String(r.customer_name)}</td>
                        <td className="px-4 py-2.5 text-xs font-mono">{String(r.customer_gstin)}</td>
                        <td className="px-4 py-2.5">{String(r.classification)}</td>
                        <td className="px-4 py-2.5">{String(r.place_of_supply)}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.taxable_value))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.cgst))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.sgst))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.igst))}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(Number(r.invoice_total))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'purchases' && purQ.data && (
            <Card noPadding>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 border-b border-slate-200 tabular-nums">
                <div>Purchases: <strong>{purQ.data.summary.total_purchases}</strong></div>
                <div>Taxable: <strong>{formatCurrency(purQ.data.summary.taxable_purchases)}</strong></div>
                <div>Input Tax: <strong>{formatCurrency(purQ.data.summary.input_tax)}</strong></div>
                <div>Total Value: <strong>{formatCurrency(purQ.data.summary.total_purchase_value)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Purchase #</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Supplier</th>
                      <th className="px-4 py-2.5">Material</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Rate</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {purQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium">{String(r.purchase_number)}</td>
                        <td className="px-4 py-2.5">{String(r.date)}</td>
                        <td className="px-4 py-2.5">{String(r.supplier_name)}</td>
                        <td className="px-4 py-2.5">{String(r.material_name)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.quantity)} {String(r.unit)}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.rate))}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(Number(r.total))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'stock' && stkQ.data && (
            <Card noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5 text-right">Opening</th>
                      <th className="px-4 py-2.5 text-right">Receipts</th>
                      <th className="px-4 py-2.5 text-right">Prod Issues</th>
                      <th className="px-4 py-2.5 text-right">Wastage</th>
                      <th className="px-4 py-2.5 text-right">Sales</th>
                      <th className="px-4 py-2.5 text-right">Closing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {stkQ.data.map((r) => (
                      <tr key={r.item_id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium">{r.item_name} ({r.unit})</td>
                        <td className="px-4 py-2.5 text-xs">{r.item_type}</td>
                        <td className="px-4 py-2.5 text-right">{r.opening}</td>
                        <td className="px-4 py-2.5 text-right">{r.receipts}</td>
                        <td className="px-4 py-2.5 text-right">{r.production_issues}</td>
                        <td className="px-4 py-2.5 text-right">{r.wastage}</td>
                        <td className="px-4 py-2.5 text-right">{r.sales}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{r.closing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'production' && prodQ.data && (
            <Card noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Production #</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5 text-right">Expected</th>
                      <th className="px-4 py-2.5 text-right">Good Output</th>
                      <th className="px-4 py-2.5 text-right">Yield %</th>
                      <th className="px-4 py-2.5 text-right">Total Cost</th>
                      <th className="px-4 py-2.5 text-right">Cost / Pkt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {prodQ.data.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium">{String(r.production_number)}</td>
                        <td className="px-4 py-2.5">{String(r.date)}</td>
                        <td className="px-4 py-2.5">{String(r.product_name)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.expected_output)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.actual_output)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.yield_percentage)}%</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.total_cost))}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(Number(r.cost_per_packet))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'variance' && varQ.data && (
            <Card noPadding>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Production #</th>
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5">Material</th>
                      <th className="px-4 py-2.5 text-right">Planned</th>
                      <th className="px-4 py-2.5 text-right">Actual</th>
                      <th className="px-4 py-2.5 text-right">Variance %</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {varQ.data.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium">{String(r.production_number)}</td>
                        <td className="px-4 py-2.5">{String(r.product_name)}</td>
                        <td className="px-4 py-2.5">{String(r.material_name)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.planned)} {String(r.unit)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.actual)} {String(r.unit)}</td>
                        <td className="px-4 py-2.5 text-right">{Number(r.variance_pct)}%</td>
                        <td className="px-4 py-2.5">
                          <Badge dot variant={r.status === 'FLAGGED' ? 'danger' : r.status === 'WARNING' ? 'warning' : 'success'}>
                            {String(r.status)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'cost' && costQ.data && (
            <Card noPadding>
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                Inventory Valuation: <strong>Weighted Average Cost</strong> | Overhead Allocation: <strong>Directly assigned to production run</strong>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Production #</th>
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5 text-right">RM</th>
                      <th className="px-4 py-2.5 text-right">Pkg</th>
                      <th className="px-4 py-2.5 text-right">Overhead</th>
                      <th className="px-4 py-2.5 text-right">Total Cost</th>
                      <th className="px-4 py-2.5 text-right">Cost / Pkt</th>
                      <th className="px-4 py-2.5 text-right">Selling</th>
                      <th className="px-4 py-2.5 text-right">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {costQ.data.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium">{String(r.production_number)}</td>
                        <td className="px-4 py-2.5">{String(r.product_name)}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.raw_material_cost))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.packaging_cost))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.labour_cost) + Number(r.gas_power_cost) + Number(r.other_overhead))}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(Number(r.total_cost))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.cost_per_packet))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.selling_price))}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                          {formatCurrency(Number(r.margin_per_packet))} ({Number(r.margin_pct)}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {tab === 'payments' && payQ.data && (
            <Card noPadding>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 border-b border-slate-200 tabular-nums">
                <div>Posted Payments: <strong>{payQ.data.summary.payment_count}</strong></div>
                <div>Collected: <strong>{formatCurrency(payQ.data.summary.total_collected)}</strong></div>
                <div>Allocated: <strong>{formatCurrency(payQ.data.summary.total_allocated)}</strong></div>
                <div>Unallocated: <strong>{formatCurrency(payQ.data.summary.total_unallocated)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left tabular-nums">
                  <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Payment #</th>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Customer</th>
                      <th className="px-4 py-2.5">Method</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5 text-right">Allocated</th>
                      <th className="px-4 py-2.5 text-right">Unallocated</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {payQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-medium">{String(r.payment_number)}</td>
                        <td className="px-4 py-2.5">{String(r.date)}</td>
                        <td className="px-4 py-2.5">{String(r.customer_name)}</td>
                        <td className="px-4 py-2.5">{String(r.payment_method)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(Number(r.amount))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.allocated))}</td>
                        <td className="px-4 py-2.5 text-right">{formatCurrency(Number(r.unallocated))}</td>
                        <td className="px-4 py-2.5"><Badge variant="info" dot>{String(r.status)}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
