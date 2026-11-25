import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { dispatchService } from '@/services/sales.service';
import type { Dispatch } from '@/types';
import { formatDate, getApiErrorMessage } from '@/utils/format';
import { EmptyState } from '@/components/ui/EmptyState';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function DispatchList() {
  const navigate = useNavigate();

  const { data, isLoading, error } = useQuery({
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
          className="font-mono font-medium text-indigo-600 hover:underline"
        >
          {d.invoice_number || d.invoice_id}
        </button>
      ),
    },
    { key: 'customer_name', header: 'Customer', render: (d) => d.customer_name || '—' },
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
      <div className="flex items-center gap-2.5">
        <Send className="w-6 h-6 text-indigo-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dispatches</h1>
          <p className="text-xs text-slate-500">
            Traceable dispatch history linked to posted GST invoices and stock movements
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load dispatches')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={Send}
          title="No dispatches recorded yet"
          description="Open a posted GST invoice and click Create Dispatch to ship goods and reduce stock."
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}
    </div>
  );
}
