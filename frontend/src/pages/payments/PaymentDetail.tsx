import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentService, receivableService } from '@/services/finance.service';
import { auditLogService } from '@/services/dashboard.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { ChevronLeftIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { DetailSkeleton } from '@/components/ui/Skeleton';

export default function PaymentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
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
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-300/80">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => navigate('/payments')}>
            <ChevronLeftIcon className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900 font-mono">{payment.payment_number}</h1>
              <Badge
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
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {payment.customer_name} | {formatDate(payment.payment_date)} | {payment.payment_method}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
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
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Payment</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(payment.amount)}</div>
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Allocated</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">{formatCurrency(payment.allocated_amount)}</div>
        </Card>
        <Card>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Unallocated Balance</div>
          <div className="text-xl font-bold text-amber-800 mt-1">{formatCurrency(payment.unallocated_amount)}</div>
        </Card>
      </div>

      <Card title="Receipt Metadata">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">Customer</div>
            <div className="font-medium text-slate-900">{payment.customer_name}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Reference / UTR</div>
            <div className="font-mono text-slate-900">{payment.reference_number || '-'}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Bank / Cash Account</div>
            <div className="font-medium text-slate-900">{payment.bank_cash_account || '-'}</div>
          </div>
        </div>
        {payment.cancellation_reason && (
          <div className="mt-3 p-3 rounded bg-red-50 border border-red-200 text-red-800 text-xs">
            Cancelled / Reversed: {payment.cancellation_reason}
          </div>
        )}
      </Card>

      <Card title="Invoice Allocations" noPadding>
        {payment.allocations.length === 0 ? (
          <div className="p-5 text-sm text-slate-500">No invoice allocations yet (unallocated credit).</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="text-[11px] uppercase text-slate-600 bg-slate-100 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Invoice Date</th>
                  <th className="px-4 py-2.5 text-right">Invoice Total</th>
                  <th className="px-4 py-2.5 text-right">Allocated Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {payment.allocations.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono font-medium text-brand-600">
                      <Link to={`/invoices/${a.invoice_id}`} className="hover:underline">
                        {a.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{a.invoice_date ? formatDate(a.invoice_date) : '-'}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(a.invoice_total)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-800">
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
          <div className="flex flex-wrap gap-2">
            {trace.chain.map((step, i) => (
              <div key={i} className="px-3 py-2 rounded border border-slate-200 bg-slate-50 text-xs">
                <div className="text-slate-500">{step.step}</div>
                <div className="font-semibold text-slate-900">{step.reference}</div>
              </div>
            ))}
          </div>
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
