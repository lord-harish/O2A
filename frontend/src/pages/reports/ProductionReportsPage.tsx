import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';
import { reportService } from '@/services/production.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Table, type TableColumn } from '@/components/ui/Table';

type ReportTab = 'production' | 'variance' | 'cost' | 'stock';

export default function ProductionReportsPage() {
  const toast = useToast();
  const [tab, setTab] = useState<ReportTab>('production');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const { data: prodRows, isLoading: l1 } = useQuery({
    queryKey: ['report-production'],
    queryFn: () => reportService.getProductionReport(),
    enabled: tab === 'production',
  });

  const { data: varRows, isLoading: l2 } = useQuery({
    queryKey: ['report-variance', flaggedOnly],
    queryFn: () => reportService.getVarianceReport({ flagged_only: flaggedOnly }),
    enabled: tab === 'variance',
  });

  const { data: costRows, isLoading: l3 } = useQuery({
    queryKey: ['report-cost'],
    queryFn: () => reportService.getCostReport(),
    enabled: tab === 'cost',
  });

  const { data: stockRows, isLoading: l4 } = useQuery({
    queryKey: ['report-stock'],
    queryFn: () => reportService.getStockReport(),
    enabled: tab === 'stock',
  });

  const handleExport = async (format: 'csv' | 'pdf') => {
    try {
      await reportService.downloadExport(
        tab,
        format,
        tab === 'variance' ? { flagged_only: flaggedOnly } : undefined
      );
      toast.success(`Exported ${tab} report as ${format.toUpperCase()}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Export failed'));
    }
  };

  const prodCols: TableColumn<Record<string, unknown>>[] = [
    { key: 'production_number', header: 'Production #' },
    { key: 'date', header: 'Date' },
    { key: 'product_name', header: 'Product' },
    { key: 'expected_output', header: 'Expected' },
    { key: 'actual_output', header: 'Actual Good' },
    { key: 'yield_percentage', header: 'Yield %', render: (r) => `${r.yield_percentage}%` },
    {
      key: 'yield_variance_pct',
      header: 'Yield Var',
      render: (r) => (
        <Badge variant={r.yield_flagged ? 'warning' : 'default'}>
          {String(r.yield_variance_pct)}%
        </Badge>
      ),
    },
    { key: 'total_cost', header: 'Total Cost', render: (r) => formatCurrency(Number(r.total_cost)) },
    { key: 'cost_per_packet', header: 'Cost/Pkt', render: (r) => formatCurrency(Number(r.cost_per_packet)) },
  ];

  const varCols: TableColumn<Record<string, unknown>>[] = [
    { key: 'production_number', header: 'Production #' },
    { key: 'product_name', header: 'Product' },
    { key: 'material_name', header: 'Material' },
    { key: 'planned', header: 'Planned', render: (r) => `${r.planned} ${r.unit}` },
    { key: 'actual', header: 'Actual', render: (r) => `${r.actual} ${r.unit}` },
    { key: 'variance_pct', header: 'Variance %', render: (r) => `${r.variance_pct}%` },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge variant={r.status === 'FLAGGED' ? 'warning' : 'success'}>
          {String(r.status)}
        </Badge>
      ),
    },
  ];

  const costCols: TableColumn<Record<string, unknown>>[] = [
    { key: 'production_number', header: 'Production #' },
    { key: 'product_name', header: 'Product' },
    { key: 'raw_material_cost', header: 'Raw Mat', render: (r) => formatCurrency(Number(r.raw_material_cost)) },
    { key: 'packaging_cost', header: 'Packaging', render: (r) => formatCurrency(Number(r.packaging_cost)) },
    { key: 'labour_cost', header: 'Labour', render: (r) => formatCurrency(Number(r.labour_cost)) },
    { key: 'gas_power_cost', header: 'Gas/Power', render: (r) => formatCurrency(Number(r.gas_power_cost)) },
    { key: 'total_cost', header: 'Total', render: (r) => <span className="font-bold">{formatCurrency(Number(r.total_cost))}</span> },
    { key: 'cost_per_packet', header: 'Cost/Pkt', render: (r) => <span className="font-bold text-indigo-600">{formatCurrency(Number(r.cost_per_packet))}</span> },
  ];

  const stockCols: TableColumn<Record<string, unknown>>[] = [
    { key: 'item_code', header: 'Code' },
    { key: 'item_name', header: 'Item' },
    { key: 'unit', header: 'Unit' },
    { key: 'opening', header: 'Opening' },
    { key: 'receipts', header: 'Receipts' },
    { key: 'production_issues', header: 'Prod Issues' },
    { key: 'wastage', header: 'Wastage' },
    { key: 'sales', header: 'Sales' },
    { key: 'closing', header: 'Closing', render: (r) => <span className="font-bold">{String(r.closing)}</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Production & Inventory Reports</h1>
            <p className="text-xs text-slate-500">
              Ledger-reconciled production, variance, costing, and stock movement reports
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => void handleExport('csv')}>
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void handleExport('pdf')}>
            <Download className="w-4 h-4" />
            Export PDF
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { key: 'production', label: 'Production Report' },
          { key: 'variance', label: 'Variance Report' },
          { key: 'cost', label: 'Costing Report' },
          { key: 'stock', label: 'Stock Report' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as ReportTab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              tab === t.key
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'variance' && (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={flaggedOnly}
            onChange={(e) => setFlaggedOnly(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          Show flagged variances only (exceeding tolerance)
        </label>
      )}

      {tab === 'production' && (
        <Table columns={prodCols} data={prodRows ?? []} loading={l1} rowKey={(r) => String(r.id)} />
      )}
      {tab === 'variance' && (
        <Table columns={varCols} data={varRows ?? []} loading={l2} rowKey={(r, i) => `${r.production_run_id}-${r.material_name}-${i}`} />
      )}
      {tab === 'cost' && (
        <Table columns={costCols} data={costRows ?? []} loading={l3} rowKey={(r) => String(r.production_run_id)} />
      )}
      {tab === 'stock' && (
        <Table columns={stockCols} data={(stockRows ?? []) as unknown as Record<string, unknown>[]} loading={l4} rowKey={(r) => `${r.item_type}-${r.item_id}`} />
      )}
    </div>
  );
}
