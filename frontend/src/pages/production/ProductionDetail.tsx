import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { inventoryService, productionService } from '@/services/production.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DetailSection } from '@/components/ui/DetailSection';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CreditCardIcon,
  FactoryIcon,
  LayersIcon,
} from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { SummaryPanel } from '@/components/ui/SummaryPanel';

export default function ProductionDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(['ADMIN', 'PRODUCTION']);

  const [postDialogOpen, setPostDialogOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const { data: run, isLoading, error, refetch } = useQuery({
    queryKey: ['production-run', id],
    queryFn: () => productionService.getById(id!),
    enabled: Boolean(id),
  });

  const { data: movements } = useQuery({
    queryKey: ['production-run-movements', id, run?.status],
    queryFn: () => inventoryService.getLedger(),
    enabled: Boolean(run && run.status === 'POSTED'),
  });

  const postMutation = useMutation({
    mutationFn: () => productionService.post(id!),
    onSuccess: () => {
      toast.success('Production run posted atomically');
      setPostDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['production-run', id] });
      queryClient.invalidateQueries({ queryKey: ['production-runs'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-balances'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to post production run')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => productionService.cancel(id!, cancelReason),
    onSuccess: () => {
      toast.success('Production run cancelled');
      setCancelModalOpen(false);
      setCancelReason('');
      queryClient.invalidateQueries({ queryKey: ['production-run', id] });
      queryClient.invalidateQueries({ queryKey: ['production-runs'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to cancel run')),
  });

  if (isLoading) return <DetailSkeleton />;

  if (error || !run) {
    return (
      <ErrorAlert
        title="Production run not found"
        message={getApiErrorMessage(error, 'Failed to load production run details')}
        onRetry={() => void refetch()}
      />
    );
  }

  const runMovements = (movements ?? []).filter((m) =>
    m.reference.includes(run.production_number)
  );

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title={run.production_number}
        subtitle={`${run.product_name} | BOM ${run.bom_code} (v${run.bom_version}) | Date: ${formatDate(run.production_date)}`}
        breadcrumbs={[
          { label: 'Production', to: '/production' },
          { label: 'Runs', to: '/production' },
          { label: run.production_number },
        ]}
        backTo="/production"
        badge={
          <div className="flex items-center gap-1.5">
            <OrderStatusBadge status={run.status} />
            {run.yield_flagged && (
              <Badge variant="warning" dot>
                Yield Variance {run.yield_variance_pct}%
              </Badge>
            )}
          </div>
        }
        actions={
          canWrite ? (
            <>
              {run.status === 'DRAFT' && (
                <Button onClick={() => setPostDialogOpen(true)}>
                  Post Production Run
                </Button>
              )}
              {run.status !== 'CANCELLED' && (
                <Button variant="danger" onClick={() => setCancelModalOpen(true)}>
                  {run.status === 'POSTED' ? 'Reverse / Cancel' : 'Cancel'}
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      {/* Output & Yield KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Expected Output"
          value={`${run.planned_output} ${run.output_unit}`}
          context={`${run.batch_count} BOM batch(es)`}
          tone="neutral"
          icon={<LayersIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Actual Good Output"
          value={`${run.actual_good_output} ${run.output_unit}`}
          context={`Wastage: ${run.wastage_output} ${run.output_unit}`}
          tone="success"
          icon={<CheckCircleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Yield & Variance"
          value={`${run.yield_percentage}%`}
          delta={`${run.yield_variance_pct > 0 ? '+' : ''}${run.yield_variance_pct}%`}
          deltaTone={run.yield_flagged ? 'negative' : 'positive'}
          context={run.yield_flagged ? 'Exceeded tolerance threshold' : 'Within BOM tolerance'}
          tone={run.yield_flagged ? 'warning' : 'success'}
          icon={run.yield_flagged ? <AlertTriangleIcon className="w-4 h-4" /> : <FactoryIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Cost / Good Packet"
          value={formatCurrency(run.cost_per_packet)}
          context={`Method: ${run.valuation_method}`}
          tone="brand"
          icon={<CreditCardIcon className="w-4 h-4" />}
        />
      </div>

      {/* Planned vs Actual Consumption Visual + Table */}
      <Card
        title="Material Consumption: Planned vs Actual & Variance"
        subtitle="BOM planned quantities compared with actual material usage and wastage"
        noPadding
      >
        <div className="p-5 border-b border-slate-200 bg-slate-50/50 space-y-3">
          {run.consumptions.map((c) => {
            const maxVal = Math.max(0.01, c.planned_quantity, c.total_consumed);
            const planW = (c.planned_quantity / maxVal) * 100;
            const actualW = (c.total_consumed / maxVal) * 100;
            return (
              <div key={`bar-${c.id}`} className="space-y-1 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{c.material_name}</span>
                    <Badge variant={c.material_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
                      {c.material_type === 'RAW_MATERIAL' ? 'Raw' : 'Pkg'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">
                      Plan {c.planned_quantity} {c.unit}
                    </span>
                    <span className="font-semibold text-slate-900">
                      Actual {c.total_consumed} {c.unit}
                    </span>
                    <Badge variant={c.is_flagged ? 'warning' : 'default'} dot={c.is_flagged}>
                      {c.variance_percentage > 0 ? `+${c.variance_percentage}%` : `${c.variance_percentage}%`}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-1.5 bg-slate-200 rounded overflow-hidden">
                    <div className="h-full bg-slate-400 rounded" style={{ width: `${planW}%` }} />
                  </div>
                  <div className="h-1.5 bg-slate-200 rounded overflow-hidden">
                    <div
                      className={`h-full rounded ${c.is_flagged ? 'bg-amber-500' : 'bg-brand-600'}`}
                      style={{ width: `${actualW}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse tabular-nums">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-600">
                <th className="px-4 py-2.5">Material</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5 text-right">Planned</th>
                <th className="px-3 py-2.5 text-right">Used</th>
                <th className="px-3 py-2.5 text-right">Damaged</th>
                <th className="px-3 py-2.5 text-right">Total Consumed</th>
                <th className="px-3 py-2.5 text-right">Variance %</th>
                <th className="px-4 py-2.5 text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {run.consumptions.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{c.material_name}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={c.material_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
                      {c.material_type === 'RAW_MATERIAL' ? 'Raw' : 'Packaging'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">{c.planned_quantity} {c.unit}</td>
                  <td className="px-3 py-2.5 text-right">{c.actual_quantity} {c.unit}</td>
                  <td className="px-3 py-2.5 text-right text-red-600">{c.damaged_quantity} {c.unit}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{c.total_consumed} {c.unit}</td>
                  <td className="px-3 py-2.5 text-right">
                    <Badge variant={c.is_flagged ? 'warning' : 'default'} dot={c.is_flagged}>
                      {c.variance_percentage > 0 ? `+${c.variance_percentage}%` : `${c.variance_percentage}%`}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(c.total_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Metadata + Cost Summary Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6">
          <DetailSection
            title="Batch Specification & Valuation"
            fields={[
              { label: 'BOM Reference', value: `${run.bom_code} (v${run.bom_version})`, mono: true },
              { label: 'Valuation Method', value: run.valuation_method },
              { label: 'Overhead Allocation', value: 'Direct batch assignment' },
              { label: 'Posted Timestamp', value: run.posted_at ? formatDateTime(run.posted_at) : 'Draft (Not Posted)' },
              ...(run.notes ? [{ label: 'Supervisor Notes', value: run.notes, fullWidth: true }] : []),
            ]}
          />
        </div>

        <div className="lg:col-span-6">
          <SummaryPanel
            title="Batch Production Costing"
            subtitle={`Calculated over ${run.actual_good_output} good packets`}
            lines={[
              { label: 'Raw Materials Cost', value: formatCurrency(run.total_material_cost) },
              { label: 'Packaging Materials Cost', value: formatCurrency(run.total_packaging_cost) },
              { label: 'Labour Cost', value: formatCurrency(run.cost_details?.labour_cost ?? 0) },
              {
                label: 'Gas / Power Overhead',
                value: formatCurrency((run.cost_details?.gas_cost ?? 0) + (run.cost_details?.power_cost ?? 0)),
              },
              { label: 'Other Overhead', value: formatCurrency(run.cost_details?.other_overhead ?? 0) },
              {
                label: 'Total Production Cost',
                value: formatCurrency(run.total_production_cost),
                emphasize: true,
                tone: 'brand',
              },
              {
                label: `Cost per Good Packet (${run.actual_good_output} pkts)`,
                value: formatCurrency(run.cost_per_packet),
                tone: 'success',
              },
            ]}
          />
        </div>
      </div>

      {/* Ledger Movements */}
      {run.status === 'POSTED' && runMovements.length > 0 && (
        <Card title="Generated Stock Ledger Movements" noPadding>
          <div className="divide-y divide-slate-200 text-xs tabular-nums">
            {runMovements.map((m) => (
              <div key={m.id} className="px-5 py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-slate-900">{m.item_name}</span>
                  <span className="ml-2 text-slate-500">({m.movement_type})</span>
                </div>
                <div className="font-mono font-semibold">
                  {m.qty_in > 0 ? (
                    <span className="text-emerald-700">+{m.qty_in} {m.unit}</span>
                  ) : (
                    <span className="text-red-700">-{m.qty_out} {m.unit}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ConfirmDialog
        isOpen={postDialogOpen}
        onClose={() => setPostDialogOpen(false)}
        onConfirm={() => postMutation.mutate()}
        title="Post Production Run"
        message={`Posting ${run.production_number} will deduct raw/packaging materials, add ${run.actual_good_output} ${run.output_unit} to finished goods, and lock variance & costing.`}
        confirmText="Post Production Run"
        variant="warning"
        loading={postMutation.isPending}
      />

      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={`Cancel ${run.production_number}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cancelMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Cancellation Reason *"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelModalOpen(false)}>Back</Button>
            <Button type="submit" variant="danger" loading={cancelMutation.isPending}>Confirm Cancel</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
