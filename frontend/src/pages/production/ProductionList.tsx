import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dashboardService } from '@/services/dashboard.service';
import { productionService } from '@/services/production.service';
import { useAuth } from '@/contexts/AuthContext';
import type { ProductionRun } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import {
  AlertTriangleIcon,
  CreditCardIcon,
  FactoryIcon,
  LayersIcon,
  PlusIcon,
} from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function ProductionList() {
  const navigate = useNavigate();
  const { hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(['ADMIN', 'PRODUCTION']);
  const [statusFilter, setStatusFilter] = useState('');

  const { data: stats } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: dashboardService.getStats,
  });

  const { data, isLoading, error, refetch } = useQuery({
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
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/production/${r.id}`);
          }}
          className="font-mono font-semibold text-brand-600 hover:underline"
        >
          {r.production_number}
        </button>
      ),
    },
    { key: 'production_date', header: 'Date', render: (r) => formatDate(r.production_date) },
    {
      key: 'product_name',
      header: 'Product & BOM',
      render: (r) => (
        <div>
          <span className="font-medium text-slate-900">{r.product_name}</span>
          <span className="ml-1.5 text-xs text-slate-500 font-mono">v{r.bom_version}</span>
        </div>
      ),
    },
    { key: 'batch_count', header: 'Batches', className: 'text-right' },
    {
      key: 'planned_output',
      header: 'Planned',
      className: 'text-right',
      render: (r) => `${r.planned_output} ${r.output_unit}`,
    },
    {
      key: 'actual_good_output',
      header: 'Actual Good',
      className: 'text-right',
      render: (r) => (
        <span className="font-semibold text-emerald-700">
          {r.actual_good_output} {r.output_unit}
        </span>
      ),
    },
    {
      key: 'yield_variance_pct',
      header: 'Yield Var',
      className: 'text-right',
      render: (r) => (
        <Badge variant={r.yield_flagged ? 'warning' : 'default'} dot={r.yield_flagged}>
          {r.yield_variance_pct > 0 ? `+${r.yield_variance_pct}%` : `${r.yield_variance_pct}%`}
        </Badge>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <OrderStatusBadge status={r.status} /> },
    {
      key: 'cost_per_packet',
      header: 'Cost / Pkt',
      className: 'text-right',
      render: (r) => <span className="font-semibold">{formatCurrency(r.cost_per_packet)}</span>,
    },
    {
      key: 'actions',
      header: 'Action',
      sortable: false,
      className: 'text-right',
      render: (r) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/production/${r.id}`);
          }}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Production Runs"
        subtitle="BOM-driven material consumption, batch yield variance tracking, and Weighted Average Costing"
        breadcrumbs={[{ label: 'Production' }, { label: 'Production Runs' }]}
        actions={
          canWrite && (
            <Button onClick={() => navigate('/production/new')}>
              <PlusIcon className="w-4 h-4" />
              New Production Run
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Posted Runs"
          value={stats?.production_runs_posted ?? 0}
          context="Audited manufacturing batches"
          tone="brand"
          icon={<FactoryIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Total Good Output"
          value={`${stats?.production_good_output ?? 0} pkts`}
          context="Transferred to finished stock"
          tone="success"
          icon={<LayersIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Variance Alerts"
          value={stats?.variance_alerts ?? 0}
          delta={(stats?.variance_alerts ?? 0) > 0 ? 'Flagged' : 'Normal'}
          deltaTone={(stats?.variance_alerts ?? 0) > 0 ? 'negative' : 'positive'}
          tone={(stats?.variance_alerts ?? 0) > 0 ? 'warning' : 'success'}
          icon={<AlertTriangleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Avg Cost / Packet"
          value={formatCurrency(stats?.avg_cost_per_packet ?? 0)}
          context="Across posted batches"
          tone="neutral"
          icon={<CreditCardIcon className="w-4 h-4" />}
        />
      </div>

      <FilterBar label="Status">
        <div className="w-48">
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
      </FilterBar>

      {error && (
        <ErrorAlert
          title="Unable to load production runs"
          message={getApiErrorMessage(error, 'Failed to load production runs')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<FactoryIcon className="w-5 h-5" />}
          title="No production runs recorded"
          description="Create a production run from an active BOM to issue materials, monitor variance, and record good output."
          action={canWrite ? { label: 'New Production Run', onClick: () => navigate('/production/new') } : undefined}
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          loading={isLoading}
          onRowClick={(r) => navigate(`/production/${r.id}`)}
        />
      )}
    </div>
  );
}
