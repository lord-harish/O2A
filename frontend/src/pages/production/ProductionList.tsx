import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Eye, Factory, Plus } from 'lucide-react';
import { dashboardService } from '@/services/dashboard.service';
import { productionService } from '@/services/production.service';
import { useAuth } from '@/contexts/AuthContext';
import type { ProductionRun } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function ProductionList() {
  const navigate = useNavigate();
  const { hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(['ADMIN', 'PRODUCTION']);
  const [statusFilter, setStatusFilter] = useState('');

  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['production-runs', statusFilter],
    queryFn: () =>
      productionService.getAll({
        status: statusFilter || undefined,
        page: 1,
        page_size: 50,
      }),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<ProductionRun>[] = [
    {
      key: 'production_number',
      header: 'Production No.',
      render: (r) => (
        <button
          type="button"
          onClick={() => navigate(`/production/${r.id}`)}
          className="font-mono font-semibold text-indigo-600 hover:underline"
        >
          {r.production_number}
        </button>
      ),
    },
    { key: 'production_date', header: 'Date', render: (r) => formatDate(r.production_date) },
    { key: 'product_name', header: 'Product', render: (r) => `${r.product_name} (v${r.bom_version})` },
    { key: 'batch_count', header: 'Batches' },
    { key: 'planned_output', header: 'Expected', render: (r) => `${r.planned_output} ${r.output_unit}` },
    { key: 'actual_good_output', header: 'Actual Good', render: (r) => `${r.actual_good_output} ${r.output_unit}` },
    {
      key: 'yield_variance_pct',
      header: 'Yield Var',
      render: (r) => (
        <span className={`inline-flex items-center gap-1 font-medium ${r.yield_flagged ? 'text-amber-700' : 'text-slate-700'}`}>
          {r.yield_variance_pct > 0 ? `+${r.yield_variance_pct}%` : `${r.yield_variance_pct}%`}
          {r.yield_flagged && <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <OrderStatusBadge status={r.status} /> },
    { key: 'cost_per_packet', header: 'Cost / Packet', render: (r) => <span className="font-semibold">{formatCurrency(r.cost_per_packet)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => navigate(`/production/${r.id}`)}>
          <Eye className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Factory className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Production Runs</h1>
            <p className="text-xs text-slate-500">
              BOM-driven material issue, yield & consumption variance, and Weighted Average Costing
            </p>
          </div>
        </div>
        {canWrite && (
          <Button onClick={() => navigate('/production/new')}>
            <Plus className="w-4 h-4" />
            New Production Run
          </Button>
        )}
      </div>

      {/* Real DB Production KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Posted Runs</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stats?.production_runs_posted ?? 0}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total Good Output</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats?.production_good_output ?? 0} pkts</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Variance Alerts</div>
          <div className="text-2xl font-bold text-amber-600 mt-1 flex items-center gap-1.5">
            {stats?.variance_alerts ?? 0}
            {(stats?.variance_alerts ?? 0) > 0 && <Badge variant="warning">Flagged</Badge>}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Avg Cost / Packet</div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">
            {formatCurrency(stats?.avg_cost_per_packet ?? 0)}
          </div>
        </div>
      </div>

      <div className="w-44">
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          placeholder="All Statuses"
          options={[
            { value: 'DRAFT', label: 'Draft' },
            { value: 'POSTED', label: 'Posted' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ]}
        />
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load production runs')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={Factory}
          title="No production runs recorded"
          description="Create a production run from an active BOM to issue materials, track variance, and produce finished goods."
          action={canWrite ? { label: '+ New Production Run', onClick: () => navigate('/production/new') } : undefined}
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}
    </div>
  );
}
