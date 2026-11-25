import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { inventoryService, productionService } from '@/services/production.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { ChevronLeftIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function ProductionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/production')}>
            <ChevronLeftIcon className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-semibold text-slate-900 font-mono">
                {run.production_number}
              </h1>
              <OrderStatusBadge status={run.status} />
              {run.yield_flagged && (
                <Badge variant="warning">Yield Variance {run.yield_variance_pct}%</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {run.product_name} · BOM {run.bom_code} (v{run.bom_version}) · Date: {formatDate(run.production_date)}
            </p>
          </div>
        </div>

        {canWrite && (
          <div className="flex gap-2">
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
          </div>
        )}
      </div>

      {/* Output & Yield Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
        <Card>
          <div className="text-xs font-medium text-slate-500">Expected Output</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">{run.planned_output} {run.output_unit}</div>
        </Card>
        <Card>
          <div className="text-xs font-medium text-slate-500">Actual Good Output</div>
          <div className="text-xl font-semibold text-emerald-700 mt-1">{run.actual_good_output} {run.output_unit}</div>
        </Card>
        <Card>
          <div className="text-xs font-medium text-slate-500">Yield & Variance</div>
          <div className="text-xl font-semibold mt-1 flex items-center gap-1.5 flex-wrap">
            <span>{run.yield_percentage}%</span>
            <span className={`text-sm ${run.yield_flagged ? 'text-amber-600' : 'text-slate-500'}`}>
              ({run.yield_variance_pct}%)
            </span>
            {run.yield_flagged && <Badge variant="warning">Flagged</Badge>}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium text-slate-500">Cost / Good Packet</div>
          <div className="text-xl font-semibold text-brand-600 mt-1">{formatCurrency(run.cost_per_packet)}</div>
        </Card>
      </div>

      {/* Material Consumption & Variance */}
      <Card title="Planned vs Actual Material Consumption & Variance">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4">Material</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3 text-right">Planned</th>
                <th className="py-2 px-3 text-right">Used</th>
                <th className="py-2 px-3 text-right">Damaged</th>
                <th className="py-2 px-3 text-right">Total Consumed</th>
                <th className="py-2 px-3 text-right">Variance %</th>
                <th className="py-2 pl-3 text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {run.consumptions.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{c.material_name}</td>
                  <td className="py-2.5 px-3">
                    <Badge variant={c.material_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
                      {c.material_type === 'RAW_MATERIAL' ? 'Raw' : 'Packaging'}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-3 text-right">{c.planned_quantity} {c.unit}</td>
                  <td className="py-2.5 px-3 text-right">{c.actual_quantity} {c.unit}</td>
                  <td className="py-2.5 px-3 text-right text-red-600">{c.damaged_quantity} {c.unit}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{c.total_consumed} {c.unit}</td>
                  <td className="py-2.5 px-3 text-right">
                    <Badge variant={c.is_flagged ? 'warning' : 'default'}>
                      {c.variance_percentage > 0 ? `+${c.variance_percentage}%` : `${c.variance_percentage}%`}
                      {c.is_flagged ? ' Flagged' : ''}
                    </Badge>
                  </td>
                  <td className="py-2.5 pl-3 text-right font-semibold">{formatCurrency(c.total_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Production Cost Breakdown */}
      <Card title="Production Costing">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-2">
            <div className="flex justify-between"><span className="text-slate-500">Inventory Valuation</span><span className="font-medium">{run.valuation_method}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Overhead Allocation</span><span className="font-medium">Directly assigned to production run</span></div>
            {run.posted_at && (
              <div className="flex justify-between"><span className="text-slate-500">Posted At</span><span>{formatDateTime(run.posted_at)}</span></div>
            )}
          </div>
          <div className="space-y-1.5 bg-slate-50 p-4 rounded-md border border-slate-200 tabular-nums">
            <div className="flex justify-between"><span className="text-slate-600">Raw Materials</span><span className="font-medium">{formatCurrency(run.total_material_cost)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Packaging Materials</span><span className="font-medium">{formatCurrency(run.total_packaging_cost)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Labour Cost</span><span className="font-medium">{formatCurrency(run.cost_details?.labour_cost ?? 0)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Gas / Power</span><span className="font-medium">{formatCurrency((run.cost_details?.gas_cost ?? 0) + (run.cost_details?.power_cost ?? 0))}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Other Overhead</span><span className="font-medium">{formatCurrency(run.cost_details?.other_overhead ?? 0)}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-300 font-semibold text-base">
              <span>Total Production Cost</span>
              <span className="text-brand-600">{formatCurrency(run.total_production_cost)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Cost per Good Packet ({run.actual_good_output} pkts)</span>
              <span className="font-semibold text-slate-900">{formatCurrency(run.cost_per_packet)}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Ledger Movements */}
      {run.status === 'POSTED' && runMovements.length > 0 && (
        <Card title="Generated Stock Ledger Movements">
          <div className="space-y-2 text-xs">
            {runMovements.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <div>
                  <span className="font-semibold text-slate-900">{m.item_name}</span>
                  <span className="ml-2 text-slate-500">({m.movement_type})</span>
                </div>
                <div className="font-mono font-semibold">
                  {m.qty_in > 0 ? (
                    <span className="text-emerald-600">+{m.qty_in} {m.unit}</span>
                  ) : (
                    <span className="text-red-600">-{m.qty_out} {m.unit}</span>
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
