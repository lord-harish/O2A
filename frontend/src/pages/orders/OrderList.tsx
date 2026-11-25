import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, Plus, ShoppingCart } from 'lucide-react';
import { orderService } from '@/services/sales.service';
import { useAuth } from '@/contexts/AuthContext';
import type { SalesOrder } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

const TABS = [
  { key: '', label: 'All' },
  { key: 'PENDING_REVIEW', label: 'Pending Review' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'INVOICED', label: 'Invoiced' },
  { key: 'DISPATCHED', label: 'Dispatched' },
  { key: 'REJECTED', label: 'Rejected' },
];

export default function OrderList() {
  const navigate = useNavigate();
  const { hasAnyRole, hasRole } = useAuth();
  const canCreate = hasAnyRole(['ADMIN', 'SALESMAN']);
  const isSalesmanOnly = hasRole('SALESMAN') && !hasAnyRole(['ADMIN', 'OWNER', 'ACCOUNTANT', 'AUDITOR']);

  const [statusTab, setStatusTab] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['orders', statusTab, search, page],
    queryFn: () =>
      orderService.getAll({
        status: statusTab || undefined,
        search: search || undefined,
        page,
        page_size: 20,
      }),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const columns: TableColumn<SalesOrder>[] = [
    {
      key: 'order_number',
      header: 'Order',
      render: (o) => (
        <button
          type="button"
          onClick={() => navigate(`/orders/${o.id}`)}
          className="font-mono font-semibold text-indigo-600 hover:underline"
        >
          {o.order_number}
        </button>
      ),
    },
    { key: 'customer_name', header: 'Customer', render: (o) => o.customer_name || '—' },
    ...(!isSalesmanOnly
      ? [{ key: 'salesman_name', header: 'Salesman', render: (o: SalesOrder) => o.salesman_name || '—' }]
      : []),
    { key: 'order_date', header: 'Date', render: (o) => formatDate(o.order_date) },
    {
      key: 'grand_total',
      header: 'Amount',
      render: (o) => <span className="font-semibold text-slate-900">{formatCurrency(o.grand_total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (o) => (
        <Button variant="ghost" size="sm" onClick={() => navigate(`/orders/${o.id}`)}>
          <Eye className="w-4 h-4" />
          Review
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShoppingCart className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {isSalesmanOnly ? 'My Orders' : 'Sales Orders'}
            </h1>
            <p className="text-xs text-slate-500">
              {isSalesmanOnly
                ? 'Track your submitted orders and delivery status'
                : 'Review incoming orders, verify stock, approve, and invoice'}
            </p>
          </div>
        </div>
        {canCreate && (
          <Button onClick={() => navigate('/orders/new')}>
            <Plus className="w-4 h-4" />
            New Order
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {TABS.map((tab) => (
          <button
            key={tab.key || 'ALL'}
            type="button"
            onClick={() => {
              setStatusTab(tab.key);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              statusTab === tab.key
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <SearchInput
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search order number or customer..."
      />

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load orders')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No orders found"
          description={
            canCreate
              ? 'Create a new sales order to start the Order-to-Audit workflow.'
              : 'No orders match the current filter.'
          }
          action={canCreate ? { label: '+ New Order', onClick: () => navigate('/orders/new') } : undefined}
        />
      ) : (
        <>
          {/* Mobile card view */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => navigate(`/orders/${o.id}`)}
                className="text-left bg-white rounded-xl border border-slate-200 p-4 space-y-2 hover:border-indigo-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-indigo-600">
                      {o.order_number}
                    </div>
                    <div className="text-base font-semibold text-slate-900">
                      {o.customer_name}
                    </div>
                  </div>
                  <OrderStatusBadge status={o.status} />
                </div>
                <div className="flex items-center justify-between text-sm pt-1">
                  <span className="text-slate-500 text-xs">{formatDate(o.order_date)}</span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(o.grand_total)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="hidden md:block">
            <Table columns={columns} data={items} loading={isLoading} />
          </div>

          {total > 20 && (
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>
                Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
