import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, FileArchive } from 'lucide-react';
import { reportService } from '@/services/production.service';
import { financeReportService } from '@/services/finance.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Business & Audit Reports</h1>
            <p className="text-xs text-slate-500">
              Single-source-of-truth Sales, GST, Purchases, Production, Costing, Stock & Collections
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => handleExport('csv')}>
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleExport('xlsx')}>
            <Download className="w-3.5 h-3.5" /> Excel (.xlsx)
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleExport('pdf')}>
            <Download className="w-3.5 h-3.5" /> PDF
          </Button>
          {canFinanceReports && (
            <Button
              size="sm"
              onClick={() => {
                const now = new Date();
                financeReportService.downloadAuditPackageZip(now.getFullYear(), now.getMonth() + 1);
              }}
            >
              <FileArchive className="w-3.5 h-3.5" /> Monthly ZIP
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === t.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-44">
            <Input label="Date From" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="w-44">
            <Input label="Date To" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          {tab === 'variance' && (
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Flagged Variances Only
            </label>
          )}
        </div>
      </Card>

      {isLoading ? (
        <LoadingSpinner message="Generating report..." />
      ) : (
        <Card>
          {tab === 'sales' && salesQ.data && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
                <div>Lines: <strong>{salesQ.data.summary.line_count}</strong></div>
                <div>Taxable: <strong>{formatCurrency(salesQ.data.summary.taxable_value)}</strong></div>
                <div>GST: <strong>{formatCurrency(salesQ.data.summary.total_gst)}</strong></div>
                <div>Gross Total: <strong>{formatCurrency(salesQ.data.summary.gross_total)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                    <tr>
                      <th className="px-3 py-2">Invoice</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Customer</th>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Taxable</th>
                      <th className="px-3 py-2 text-right">GST</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2">Pay Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {salesQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium text-indigo-600">{String(r.invoice_number)}</td>
                        <td className="px-3 py-2">{String(r.invoice_date)}</td>
                        <td className="px-3 py-2">{String(r.customer_name)}</td>
                        <td className="px-3 py-2">{String(r.product_name)}</td>
                        <td className="px-3 py-2 text-right">{Number(r.quantity)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.taxable_value))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.cgst) + Number(r.sgst) + Number(r.igst))}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(r.total))}</td>
                        <td className="px-3 py-2"><Badge variant="info">{String(r.payment_status)}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'gst' && gstQ.data && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-800">
                {gstQ.data.disclaimer}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
                <div>Invoices: <strong>{gstQ.data.summary.invoice_count}</strong></div>
                <div>Taxable: <strong>{formatCurrency(gstQ.data.summary.taxable_sales)}</strong></div>
                <div>CGST: <strong>{formatCurrency(gstQ.data.summary.cgst)}</strong></div>
                <div>SGST: <strong>{formatCurrency(gstQ.data.summary.sgst)}</strong></div>
                <div>IGST: <strong>{formatCurrency(gstQ.data.summary.igst)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                    <tr>
                      <th className="px-3 py-2">Invoice</th>
                      <th className="px-3 py-2">Customer</th>
                      <th className="px-3 py-2">GSTIN</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Place of Supply</th>
                      <th className="px-3 py-2 text-right">Taxable</th>
                      <th className="px-3 py-2 text-right">CGST</th>
                      <th className="px-3 py-2 text-right">SGST</th>
                      <th className="px-3 py-2 text-right">IGST</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gstQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{String(r.invoice_number)}</td>
                        <td className="px-3 py-2">{String(r.customer_name)}</td>
                        <td className="px-3 py-2 text-xs font-mono">{String(r.customer_gstin)}</td>
                        <td className="px-3 py-2">{String(r.classification)}</td>
                        <td className="px-3 py-2">{String(r.place_of_supply)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.taxable_value))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.cgst))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.sgst))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.igst))}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(r.invoice_total))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'purchases' && purQ.data && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
                <div>Purchases: <strong>{purQ.data.summary.total_purchases}</strong></div>
                <div>Taxable: <strong>{formatCurrency(purQ.data.summary.taxable_purchases)}</strong></div>
                <div>Input Tax: <strong>{formatCurrency(purQ.data.summary.input_tax)}</strong></div>
                <div>Total Value: <strong>{formatCurrency(purQ.data.summary.total_purchase_value)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                    <tr>
                      <th className="px-3 py-2">Purchase #</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Supplier</th>
                      <th className="px-3 py-2">Material</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {purQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{String(r.purchase_number)}</td>
                        <td className="px-3 py-2">{String(r.date)}</td>
                        <td className="px-3 py-2">{String(r.supplier_name)}</td>
                        <td className="px-3 py-2">{String(r.material_name)}</td>
                        <td className="px-3 py-2 text-right">{Number(r.quantity)} {String(r.unit)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.rate))}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(r.total))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'stock' && stkQ.data && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2 text-right">Opening</th>
                    <th className="px-3 py-2 text-right">Receipts</th>
                    <th className="px-3 py-2 text-right">Prod Issues</th>
                    <th className="px-3 py-2 text-right">Wastage</th>
                    <th className="px-3 py-2 text-right">Sales</th>
                    <th className="px-3 py-2 text-right">Closing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stkQ.data.map((r) => (
                    <tr key={r.item_id}>
                      <td className="px-3 py-2 font-medium">{r.item_name} ({r.unit})</td>
                      <td className="px-3 py-2 text-xs">{r.item_type}</td>
                      <td className="px-3 py-2 text-right">{r.opening}</td>
                      <td className="px-3 py-2 text-right">{r.receipts}</td>
                      <td className="px-3 py-2 text-right">{r.production_issues}</td>
                      <td className="px-3 py-2 text-right">{r.wastage}</td>
                      <td className="px-3 py-2 text-right">{r.sales}</td>
                      <td className="px-3 py-2 text-right font-bold">{r.closing}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'production' && prodQ.data && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                  <tr>
                    <th className="px-3 py-2">Production #</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2 text-right">Expected</th>
                    <th className="px-3 py-2 text-right">Good Output</th>
                    <th className="px-3 py-2 text-right">Yield %</th>
                    <th className="px-3 py-2 text-right">Total Cost</th>
                    <th className="px-3 py-2 text-right">Cost / Pkt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {prodQ.data.map((r: Record<string, unknown>, i: number) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-medium">{String(r.production_number)}</td>
                      <td className="px-3 py-2">{String(r.date)}</td>
                      <td className="px-3 py-2">{String(r.product_name)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.expected_output)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.actual_output)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.yield_percentage)}%</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(Number(r.total_cost))}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(r.cost_per_packet))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'variance' && varQ.data && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                  <tr>
                    <th className="px-3 py-2">Production #</th>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2 text-right">Planned</th>
                    <th className="px-3 py-2 text-right">Actual</th>
                    <th className="px-3 py-2 text-right">Variance %</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {varQ.data.map((r: Record<string, unknown>, i: number) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-medium">{String(r.production_number)}</td>
                      <td className="px-3 py-2">{String(r.product_name)}</td>
                      <td className="px-3 py-2">{String(r.material_name)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.planned)} {String(r.unit)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.actual)} {String(r.unit)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.variance_pct)}%</td>
                      <td className="px-3 py-2">
                        <Badge variant={r.status === 'FLAGGED' ? 'danger' : r.status === 'WARNING' ? 'warning' : 'success'}>
                          {String(r.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'cost' && costQ.data && (
            <div className="space-y-3">
              <div className="text-xs text-slate-500">
                Inventory Valuation: <strong>Weighted Average Cost</strong> · Overhead Allocation: <strong>Directly assigned to production run</strong>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                    <tr>
                      <th className="px-3 py-2">Production #</th>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2 text-right">RM</th>
                      <th className="px-3 py-2 text-right">Pkg</th>
                      <th className="px-3 py-2 text-right">Overhead</th>
                      <th className="px-3 py-2 text-right">Total Cost</th>
                      <th className="px-3 py-2 text-right">Cost / Pkt</th>
                      <th className="px-3 py-2 text-right">Selling</th>
                      <th className="px-3 py-2 text-right">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {costQ.data.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{String(r.production_number)}</td>
                        <td className="px-3 py-2">{String(r.product_name)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.raw_material_cost))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.packaging_cost))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.labour_cost) + Number(r.gas_power_cost) + Number(r.other_overhead))}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(r.total_cost))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.cost_per_packet))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.selling_price))}</td>
                        <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                          {formatCurrency(Number(r.margin_per_packet))} ({Number(r.margin_pct)}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'payments' && payQ.data && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-slate-50 p-3 rounded-lg">
                <div>Posted Payments: <strong>{payQ.data.summary.payment_count}</strong></div>
                <div>Collected: <strong>{formatCurrency(payQ.data.summary.total_collected)}</strong></div>
                <div>Allocated: <strong>{formatCurrency(payQ.data.summary.total_allocated)}</strong></div>
                <div>Unallocated: <strong>{formatCurrency(payQ.data.summary.total_unallocated)}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                    <tr>
                      <th className="px-3 py-2">Payment #</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Customer</th>
                      <th className="px-3 py-2">Method</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                      <th className="px-3 py-2 text-right">Allocated</th>
                      <th className="px-3 py-2 text-right">Unallocated</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payQ.data.items.map((r: Record<string, unknown>, i: number) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{String(r.payment_number)}</td>
                        <td className="px-3 py-2">{String(r.date)}</td>
                        <td className="px-3 py-2">{String(r.customer_name)}</td>
                        <td className="px-3 py-2">{String(r.payment_method)}</td>
                        <td className="px-3 py-2 text-right font-semibold">{formatCurrency(Number(r.amount))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.allocated))}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(Number(r.unallocated))}</td>
                        <td className="px-3 py-2"><Badge variant="info">{String(r.status)}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
