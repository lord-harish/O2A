import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentService, receivableService } from '@/services/finance.service';
import { auditLogService } from '@/services/dashboard.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DetailSection } from '@/components/ui/DetailSection';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { CheckCircleIcon, ClockIcon, CreditCardIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { Timeline } from '@/components/ui/Timeline';

export default function PaymentDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocInputs, setAllocInputs] = useState<Record<string, string>>({});

  const { data: payment, isLoading, error, refetch } = useQuery({
    queryKey: ['payment', id],
    queryFn: () => paymentService.getById(id!),
    enabled: Boolean(id),
  });

  const { data: trace } = useQuery({
    queryKey: ['trace', 'PAYMENT', id],
    queryFn: () => auditLogService.getTrace('PAYMENT', id!),
    enabled: Boolean(id),
  });

  const { data: openAR } = useQuery({
    queryKey: ['receivables-for-alloc', payment?.customer_id],
    queryFn: () => receivableService.getSummary({ customer_id: payment!.customer_id }),
    enabled: allocOpen && Boolean(payment?.customer_id),
  });

  const postMutation = useMutation({
    mutationFn: () => paymentService.post(id!),
    onSuccess: () => {
      toast.success('Payment posted');
      queryClient.invalidateQueries({ queryKey: ['payment', id] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to post payment')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => paymentService.cancel(id!, cancelReason),
    onSuccess: () => {
      toast.success('Payment reversed / cancelled');
      setCancelOpen(false);
      setCancelReason('');
      queryClient.invalidateQueries({ queryKey: ['payment', id] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to cancel payment')),
  });

  const allocateMutation = useMutation({
    mutationFn: () => {
      const allocations = Object.entries(allocInputs)
        .map(([invoice_id, val]) => ({ invoice_id, allocated_amount: Number(val) }))
        .filter((a) => a.allocated_amount > 0);
      return paymentService.allocate(id!, allocations);
    },
    onSuccess: () => {
      toast.success('Payment allocated to invoices');
      setAllocOpen(false);
      setAllocInputs({});
      queryClient.invalidateQueries({ queryKey: ['payment', id] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to allocate payment')),
  });

  if (isLoading) return <DetailSkeleton />;
  if (error || !payment) {
    return (
      <ErrorAlert
        title="Payment Unavailable"
        message={getApiErrorMessage(error, 'Payment not found')}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title={payment.payment_number}
        subtitle={`${payment.customer_name} | ${formatDate(payment.payment_date)} | ${payment.payment_method}`}
        breadcrumbs={[
          { label: 'Sales', to: '/payments' },
          { label: 'Payments', to: '/payments' },
          { label: payment.payment_number },
        ]}
        backTo="/payments"
        badge={
          <Badge
            dot
            variant={
              payment.status === 'POSTED'
                ? 'success'
                : payment.status === 'CANCELLED'
                ? 'danger'
                : 'warning'
            }
          >
            {payment.status}
          </Badge>
        }
        actions={
          <>
            {isAdmin && payment.status === 'DRAFT' && (
              <Button onClick={() => postMutation.mutate()} loading={postMutation.isPending}>
                Post Payment
              </Button>
            )}
            {isAdmin && payment.status === 'POSTED' && payment.unallocated_amount > 0 && (
              <Button variant="secondary" onClick={() => setAllocOpen(true)}>
                Allocate Unapplied ({formatCurrency(payment.unallocated_amount)})
              </Button>
            )}
            {isAdmin && payment.status !== 'CANCELLED' && (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                Reverse / Cancel
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="Total Payment"
          value={formatCurrency(payment.amount)}
          context={payment.payment_method}
          tone="brand"
          icon={<CreditCardIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Allocated"
          value={formatCurrency(payment.allocated_amount)}
          context={`${payment.allocations.length} invoice allocation(s)`}
          tone="success"
          icon={<CheckCircleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Unallocated Balance"
          value={formatCurrency(payment.unallocated_amount)}
          context={payment.unallocated_amount > 0 ? 'Available for allocation' : 'Fully applied'}
          tone={payment.unallocated_amount > 0 ? 'warning' : 'neutral'}
          icon={<ClockIcon className="w-4 h-4" />}
        />
      </div>

      {payment.cancellation_reason && (
        <ErrorAlert
          title="Payment Cancelled / Reversed"
          message={payment.cancellation_reason}
        />
      )}

      <DetailSection
        title="Receipt Metadata"
        columns={3}
        fields={[
          { label: 'Customer', value: payment.customer_name || '-' },
          { label: 'Reference / UTR', value: payment.reference_number || '-', mono: true },
          { label: 'Bank / Cash Account', value: payment.bank_cash_account || '-' },
          ...(payment.notes ? [{ label: 'Notes', value: payment.notes, fullWidth: true }] : []),
        ]}
      />

      <Card title="Invoice Allocations" noPadding>
        {payment.allocations.length === 0 ? (
          <div className="p-5 text-sm text-slate-500">No invoice allocations yet (unallocated credit).</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Invoice Date</th>
                  <th className="px-4 py-2.5 text-right">Invoice Total</th>
                  <th className="px-4 py-2.5 text-right">Allocated Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {payment.allocations.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-brand-600">
                      <Link to={`/invoices/${a.invoice_id}`} className="hover:underline">
                        {a.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{a.invoice_date ? formatDate(a.invoice_date) : '-'}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(a.invoice_total)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                      {formatCurrency(a.allocated_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {trace && trace.chain.length > 0 && (
        <Card title="Audit Traceability Chain">
          <Timeline
            steps={trace.chain.map((step) => ({
              title: step.step,
              reference: step.reference,
              status: step.status,
              done: step.status !== 'DRAFT' && step.status !== 'CANCELLED',
            }))}
          />
        </Card>
      )}

      <Modal isOpen={cancelOpen} onClose={() => setCancelOpen(false)} title="Reverse or Cancel Payment">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Reversing this payment preserves the immutable receipt record, marks it cancelled, and restores the outstanding balance on allocated invoices.
          </p>
          <Input
            label="Cancellation Reason *"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Cheque returned / incorrect entry"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelOpen(false)}>Close</Button>
            <Button
              variant="danger"
              disabled={!cancelReason.trim()}
              loading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Confirm Reversal
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={allocOpen} onClose={() => setAllocOpen(false)} title="Allocate Unapplied Balance">
        <div className="space-y-4">
          <p className="text-xs text-slate-600 tabular-nums">
            Available unallocated balance: <strong>{formatCurrency(payment.unallocated_amount)}</strong>
          </p>
          {(openAR?.invoices ?? [])
            .filter((i) => i.outstanding_amount > 0)
            .map((inv) => (
              <div key={inv.invoice_id} className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-mono font-medium">{inv.invoice_number}</div>
                  <div className="text-xs text-slate-500">
                    Outstanding: {formatCurrency(inv.outstanding_amount)}
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  max={inv.outstanding_amount}
                  step="0.01"
                  value={allocInputs[inv.invoice_id] ?? ''}
                  onChange={(e) => setAllocInputs((p) => ({ ...p, [inv.invoice_id]: e.target.value }))}
                  placeholder="0.00"
                  className="w-32 px-2.5 py-1.5 border border-slate-300 rounded text-right tabular-nums"
                />
              </div>
            ))}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAllocOpen(false)}>Cancel</Button>
            <Button loading={allocateMutation.isPending} onClick={() => allocateMutation.mutate()}>
              Save Allocation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
