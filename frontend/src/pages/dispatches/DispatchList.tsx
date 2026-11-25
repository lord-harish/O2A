import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dispatchService } from '@/services/sales.service';
import type { Dispatch } from '@/types';
import { formatDate, getApiErrorMessage } from '@/utils/format';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function DispatchList() {
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dispatches'],
    queryFn: () => dispatchService.getAll({ page: 1, page_size: 50 }),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<Dispatch>[] = [
    {
      key: 'dispatch_number',
      header: 'Dispatch #',
      render: (d) => <span className="font-mono font-semibold text-slate-900">{d.dispatch_number}</span>,
    },
    {
      key: 'invoice_number',
      header: 'Invoice #',
      render: (d) => (
        <button
          type="button"
          onClick={() => navigate(`/invoices/${d.invoice_id}`)}
          className="font-mono font-medium text-brand-600 hover:underline"
        >
          {d.invoice_number || d.invoice_id}
        </button>
      ),
    },
    { key: 'customer_name', header: 'Customer', render: (d) => d.customer_name || '-' },
    { key: 'dispatch_date', header: 'Dispatch Date', render: (d) => formatDate(d.dispatch_date) },
    {
      key: 'items',
      header: 'Dispatched Qty',
      render: (d) =>
        d.items.map((i) => `${i.product_name || i.product_code}: ${i.quantity}`).join(', '),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => <OrderStatusBadge status={d.status} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-300/80">
        <h1 className="text-xl font-bold text-slate-900">Dispatches</h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Dispatch records linked to posted GST invoices and finished goods stock issues
        </p>
      </div>

      {error && (
        <ErrorAlert
          title="Unable to load dispatches"
          message={getApiErrorMessage(error, 'Failed to load dispatches')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          title="No dispatches recorded"
          description="Open a posted GST invoice and select Create Dispatch to ship goods and update finished stock."
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}
    </div>
  );
}
