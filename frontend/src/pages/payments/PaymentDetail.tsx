import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { paymentService, receivableService } from '@/services/finance.service';
import { auditLogService } from '@/services/dashboard.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';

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

  const { data: payment, isLoading, error } = useQuery({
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

  if (isLoading) return <LoadingSpinner message="Loading payment..." />;
  if (error || !payment) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(error, 'Payment not found')}
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/payments')}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900">{payment.payment_number}</h1>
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
            <p className="text-xs text-slate-500">
              {payment.customer_name} · {formatDate(payment.payment_date)} · {payment.payment_method}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && payment.status === 'DRAFT' && (
            <Button onClick={() => postMutation.mutate()} loading={postMutation.isPending}>
              <CheckCircle2 className="w-4 h-4" />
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
              <XCircle className="w-4 h-4" />
              Reverse / Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs text-slate-500">Total Payment</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(payment.amount)}</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Allocated</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(payment.allocated_amount)}</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Unallocated Balance</div>
          <div className="text-xl font-bold text-amber-600 mt-1">{formatCurrency(payment.unallocated_amount)}</div>
        </Card>
      </div>

      <Card>
        <h2 className="text-base font-semibold text-slate-900 mb-3">Receipt Details</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">Customer</div>
            <div className="font-medium text-slate-900">{payment.customer_name}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Reference / UTR</div>
            <div className="font-medium text-slate-900">{payment.reference_number || '—'}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Bank / Cash Account</div>
            <div className="font-medium text-slate-900">{payment.bank_cash_account || '—'}</div>
          </div>
        </div>
        {payment.cancellation_reason && (
          <div className="mt-3 p-3 rounded-lg bg-red-50 text-red-700 text-xs">
            Cancelled / Reversed: {payment.cancellation_reason}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-slate-900 mb-3">Invoice Allocations</h2>
        {payment.allocations.length === 0 ? (
          <div className="text-sm text-slate-500">No invoice allocations yet (unallocated credit).</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
              <tr>
                <th className="px-3 py-2">Invoice #</th>
                <th className="px-3 py-2">Invoice Date</th>
                <th className="px-3 py-2 text-right">Invoice Total</th>
                <th className="px-3 py-2 text-right">Allocated Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payment.allocations.map((a) => (
                <tr key={a.id}>
                  <td className="px-3 py-2 font-medium text-indigo-600">
                    <Link to={`/invoices/${a.invoice_id}`} className="hover:underline">
                      {a.invoice_number}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{a.invoice_date ? formatDate(a.invoice_date) : '—'}</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(a.invoice_total)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                    {formatCurrency(a.allocated_amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {trace && trace.chain.length > 0 && (
        <Card>
          <h2 className="text-base font-semibold text-slate-900 mb-3">Audit Traceability Chain</h2>
          <div className="flex flex-wrap gap-2">
            {trace.chain.map((step, i) => (
              <div key={i} className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                <div className="text-slate-500">{step.step}</div>
                <div className="font-semibold text-slate-900">{step.reference}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal isOpen={cancelOpen} onClose={() => setCancelOpen(false)} title="Reverse / Cancel Payment">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Reversing this payment preserves the immutable receipt record, marks it cancelled, and restores the outstanding balance on allocated invoices.
          </p>
          <Input
            label="Cancellation Reason *"
            required
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Cheque bounced / wrong entry"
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
          <p className="text-xs text-slate-500">
            Available unallocated balance: <strong>{formatCurrency(payment.unallocated_amount)}</strong>
          </p>
          {(openAR?.invoices ?? [])
            .filter((i) => i.outstanding_amount > 0)
            .map((inv) => (
              <div key={inv.invoice_id} className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-medium">{inv.invoice_number}</div>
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
                  className="w-32 px-2 py-1 border border-slate-300 rounded text-right"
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
