import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { orderService } from '@/services/sales.service';
import { useAuth } from '@/contexts/AuthContext';
import type { SalesOrder } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { PlusIcon, ShoppingBagIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Table, type TableColumn } from '@/components/ui/Table';

const TABS = [
  { key: '', label: 'All Orders' },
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

  const { data, isLoading, error, refetch } = useQuery({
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
      header: 'Order No.',
      render: (o) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/orders/${o.id}`);
          }}
          className="font-mono font-semibold text-brand-600 hover:underline"
        >
          {o.order_number}
        </button>
      ),
    },
    { key: 'customer_name', header: 'Customer', render: (o) => <span className="font-medium text-slate-900">{o.customer_name || '-'}</span> },
    ...(!isSalesmanOnly
      ? [{ key: 'salesman_name', header: 'Salesman', render: (o: SalesOrder) => o.salesman_name || '-' }]
      : []),
    { key: 'order_date', header: 'Date', render: (o) => formatDate(o.order_date) },
    {
      key: 'grand_total',
      header: 'Amount',
      className: 'text-right',
      render: (o) => <span className="font-semibold text-slate-900 tabular-nums">{formatCurrency(o.grand_total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
    {
      key: 'actions',
      header: 'Action',
      sortable: false,
      className: 'text-right',
      render: (o) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/orders/${o.id}`);
          }}
        >
          {o.status === 'SUBMITTED' || o.status === 'UNDER_REVIEW' ? 'Review' : 'View'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={isSalesmanOnly ? 'My Sales Orders' : 'Sales Orders'}
        subtitle={
          isSalesmanOnly
            ? 'Track submitted customer orders, approvals, and dispatch status'
            : 'Review incoming salesman orders, verify available finished stock, approve, and invoice'
        }
        breadcrumbs={[{ label: 'Sales' }, { label: 'Orders' }]}
        actions={
          canCreate && (
            <Button onClick={() => navigate('/orders/new')}>
              <PlusIcon className="w-4 h-4" />
              New Order
            </Button>
          )
        }
      />

      <FilterBar label="Filter">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => (
            <button
              key={tab.key || 'ALL'}
              type="button"
              onClick={() => {
                setStatusTab(tab.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                statusTab === tab.key
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="w-full sm:w-64 md:ml-auto">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search order # or customer..."
          />
        </div>
      </FilterBar>

      {error && (
        <ErrorAlert
          title="Unable to load sales orders"
          message={getApiErrorMessage(error, 'Failed to load orders')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBagIcon className="w-5 h-5" />}
          title="No orders match the current view"
          description={
            canCreate
              ? 'Create a new customer sales order to initiate verification, GST invoicing, and dispatch.'
              : 'No orders match the selected status or search query.'
          }
          action={canCreate ? { label: 'New Order', onClick: () => navigate('/orders/new') } : undefined}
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
                className="text-left bg-white rounded-md border border-slate-300/80 p-4 space-y-2 hover:border-brand-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-brand-600">
                      {o.order_number}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {o.customer_name}
                    </div>
                  </div>
                  <OrderStatusBadge status={o.status} />
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 tabular-nums">
                  <span className="text-slate-500">{formatDate(o.order_date)}</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {formatCurrency(o.grand_total)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="hidden md:block">
            <Table
              columns={columns}
              data={items}
              loading={isLoading}
              onRowClick={(o) => navigate(`/orders/${o.id}`)}
              pagination={{ page, pageSize: 20, total, onPageChange: setPage }}
            />
          </div>
        </>
      )}
    </div>
  );
}
