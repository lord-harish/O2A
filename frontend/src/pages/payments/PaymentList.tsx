import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentService } from '@/services/finance.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { Payment } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { PlusIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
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

  const { data, isLoading, error, refetch } = useQuery({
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
        <Link
          to={`/payments/${p.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-mono font-semibold text-brand-600 hover:underline"
        >
          {p.payment_number}
        </Link>
      ),
    },
    { key: 'payment_date', header: 'Date', render: (p) => formatDate(p.payment_date) },
    { key: 'customer_name', header: 'Customer', render: (p) => <span className="font-medium text-slate-900">{p.customer_name || '-'}</span> },
    { key: 'payment_method', header: 'Method', render: (p) => <Badge variant="info">{p.payment_method}</Badge> },
    { key: 'reference_number', header: 'Ref #', render: (p) => <span className="font-mono text-xs">{p.reference_number || '-'}</span> },
    {
      key: 'amount',
      header: 'Amount',
      className: 'text-right',
      render: (p) => <span className="font-semibold text-slate-900">{formatCurrency(p.amount)}</span>,
    },
    { key: 'allocated_amount', header: 'Allocated', className: 'text-right', render: (p) => formatCurrency(p.allocated_amount) },
    {
      key: 'unallocated_amount',
      header: 'Unallocated',
      className: 'text-right',
      render: (p) =>
        p.unallocated_amount > 0 ? (
          <span className="font-semibold text-amber-800">{formatCurrency(p.unallocated_amount)}</span>
        ) : (
          formatCurrency(0)
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <Badge
          dot
          variant={p.status === 'POSTED' ? 'success' : p.status === 'CANCELLED' ? 'danger' : 'warning'}
        >
          {p.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      className: 'text-right',
      render: (p) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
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
      <PageHeader
        title="Payments and Receipts"
        subtitle="Customer collections, multi-invoice allocations, and unallocated advances"
        breadcrumbs={[{ label: 'Sales' }, { label: 'Payments' }]}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/receivables')}>
              Receivables & Ageing
            </Button>
            {isAdmin && (
              <Button onClick={() => navigate('/payments/new')}>
                <PlusIcon className="w-4 h-4" />
                Record Payment
              </Button>
            )}
          </>
        }
      />

      <FilterBar label="Filter">
        <div className="w-44">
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
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={unallocatedOnly}
            onChange={(e) => setUnallocatedOnly(e.target.checked)}
            className="rounded border-slate-300 text-brand-600"
          />
          Unallocated Payments Only
        </label>
      </FilterBar>

      {error ? (
        <ErrorAlert
          title="Unable to load payments"
          message={getApiErrorMessage(error, 'Failed to fetch payments')}
          onRetry={() => void refetch()}
        />
      ) : (
        <Table
          columns={columns}
          data={data?.items ?? []}
          loading={isLoading}
          onRowClick={(p) => navigate(`/payments/${p.id}`)}
          emptyMessage="No customer payments recorded yet."
        />
      )}
    </div>
  );
}
