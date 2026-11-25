import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, ShoppingBag, XCircle } from 'lucide-react';
import { purchaseService } from '@/services/production.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { Purchase } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function PurchaseList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasAnyRole } = useAuth();
  const canWrite = hasAnyRole(['ADMIN', 'PRODUCTION']);

  const [statusFilter, setStatusFilter] = useState('');
  const [postTarget, setPostTarget] = useState<Purchase | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['purchases', statusFilter],
    queryFn: () =>
      purchaseService.getAll({
        status: statusFilter || undefined,
        page: 1,
        page_size: 50,
      }),
  });

  const postMutation = useMutation({
    mutationFn: (id: string) => purchaseService.post(id),
    onSuccess: (p) => {
      toast.success(`Purchase ${p.purchase_number} posted & stock received`);
      setPostTarget(null);
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-balances'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to post purchase')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => purchaseService.cancel(cancelTarget!.id, cancelReason),
    onSuccess: () => {
      toast.success('Purchase cancelled');
      setCancelTarget(null);
      setCancelReason('');
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to cancel purchase')),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<Purchase>[] = [
    {
      key: 'purchase_number',
      header: 'Purchase #',
      render: (p) => <span className="font-mono font-semibold text-slate-900">{p.purchase_number}</span>,
    },
    { key: 'supplier_name', header: 'Supplier', render: (p) => p.supplier_name || '—' },
    { key: 'purchase_date', header: 'Date', render: (p) => formatDate(p.purchase_date) },
    {
      key: 'items',
      header: 'Materials',
      render: (p) =>
        p.items.map((i) => `${i.material_name}: ${i.quantity} ${i.unit} @ ${formatCurrency(i.unit_price)}`).join(', '),
    },
    {
      key: 'total_amount',
      header: 'Total',
      render: (p) => <span className="font-semibold">{formatCurrency(p.total_amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <OrderStatusBadge status={p.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (p) =>
        canWrite && p.status === 'DRAFT' ? (
          <div className="flex items-center gap-1.5">
            <Button size="sm" onClick={() => setPostTarget(p)}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Post Receipt
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setCancelTarget(p)}>
              <XCircle className="w-4 h-4 text-red-500" />
            </Button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Purchases & Material Receipts</h1>
            <p className="text-xs text-slate-500">
              Posting a purchase creates stock receipts in the ledger and updates Weighted Average Cost
            </p>
          </div>
        </div>
        {canWrite && (
          <Button onClick={() => navigate('/purchases/new')}>
            <Plus className="w-4 h-4" />
            New Purchase
          </Button>
        )}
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
          {getApiErrorMessage(error, 'Failed to load purchases')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No purchases recorded"
          description="Record a raw material or packaging purchase to receive stock into the ledger."
          action={canWrite ? { label: '+ New Purchase', onClick: () => navigate('/purchases/new') } : undefined}
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}

      <ConfirmDialog
        isOpen={Boolean(postTarget)}
        onClose={() => setPostTarget(null)}
        onConfirm={() => postTarget && postMutation.mutate(postTarget.id)}
        title="Post Purchase Receipt"
        message={`Posting ${postTarget?.purchase_number} (${formatCurrency(postTarget?.total_amount ?? 0)}) will add received stock to the ledger and update Weighted Average Cost.`}
        confirmText="Post Receipt"
        variant="warning"
        loading={postMutation.isPending}
      />

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel ${cancelTarget?.purchase_number}`}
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
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>Back</Button>
            <Button type="submit" variant="danger" loading={cancelMutation.isPending}>Cancel Purchase</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
