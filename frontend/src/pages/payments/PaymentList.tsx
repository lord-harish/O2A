import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Plus } from 'lucide-react';
import { paymentService } from '@/services/finance.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { Payment } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function PaymentList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [statusFilter, setStatusFilter] = useState('');
  const [unallocatedOnly, setUnallocatedOnly] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['payments', statusFilter, unallocatedOnly],
    queryFn: () =>
      paymentService.getAll({
        status: statusFilter || undefined,
        unallocated_only: unallocatedOnly,
      }),
  });

  const postMutation = useMutation({
    mutationFn: (id: string) => paymentService.post(id),
    onSuccess: (p) => {
      toast.success(`Payment ${p.payment_number} posted`);
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      queryClient.invalidateQueries({ queryKey: ['owner-dashboard'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to post payment')),
  });

  const columns: TableColumn<Payment>[] = [
    {
      key: 'payment_number',
      header: 'Payment #',
      render: (p) => (
        <Link to={`/payments/${p.id}`} className="font-semibold text-indigo-600 hover:underline">
          {p.payment_number}
        </Link>
      ),
    },
    { key: 'payment_date', header: 'Date', render: (p) => formatDate(p.payment_date) },
    { key: 'customer_name', header: 'Customer', render: (p) => p.customer_name || '—' },
    { key: 'payment_method', header: 'Method', render: (p) => <Badge variant="info">{p.payment_method}</Badge> },
    { key: 'reference_number', header: 'Ref #', render: (p) => p.reference_number || '—' },
    {
      key: 'amount',
      header: 'Amount',
      render: (p) => <span className="font-semibold text-slate-900">{formatCurrency(p.amount)}</span>,
    },
    { key: 'allocated_amount', header: 'Allocated', render: (p) => formatCurrency(p.allocated_amount) },
    {
      key: 'unallocated_amount',
      header: 'Unallocated',
      render: (p) =>
        p.unallocated_amount > 0 ? (
          <span className="font-semibold text-amber-600">{formatCurrency(p.unallocated_amount)}</span>
        ) : (
          formatCurrency(0)
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <Badge
          variant={p.status === 'POSTED' ? 'success' : p.status === 'CANCELLED' ? 'danger' : 'warning'}
        >
          {p.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (p) => (
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => navigate(`/payments/${p.id}`)}>
            View
          </Button>
          {isAdmin && p.status === 'DRAFT' && (
            <Button
              size="sm"
              loading={postMutation.isPending}
              onClick={() => postMutation.mutate(p.id)}
            >
              Post
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CreditCard className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Payments & Receipts</h1>
            <p className="text-xs text-slate-500">
              Customer receipts, multi-invoice allocations, and unallocated credits
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/receivables')}>
            Receivables & Ageing
          </Button>
          {isAdmin && (
            <Button onClick={() => navigate('/payments/new')}>
              <Plus className="w-4 h-4" />
              Record Payment
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { value: 'POSTED', label: 'POSTED' },
              { value: 'DRAFT', label: 'DRAFT' },
              { value: 'CANCELLED', label: 'CANCELLED' },
            ]}
          />
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={unallocatedOnly}
            onChange={(e) => setUnallocatedOnly(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          Unallocated Payments Only
        </label>
      </div>

      {error ? (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load payments')}
        </div>
      ) : (
        <Table
          columns={columns}
          data={data?.items ?? []}
          loading={isLoading}
          emptyMessage="No payments recorded yet."
        />
      )}
    </div>
  );
}
