import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { customerService } from '@/services/customer.service';
import type { SalesOrder } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { ChevronLeftIcon } from '@/components/ui/Icons';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function CustomerSales() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['customer-sales', id],
    queryFn: () => customerService.getSalesSummary(id!),
    enabled: Boolean(id),
  });

  if (isLoading) return <DetailSkeleton />;

  if (error || !data) {
    return (
      <ErrorAlert
        title="Customer sales unavailable"
        message={getApiErrorMessage(error, 'Failed to load customer sales')}
        onRetry={() => void refetch()}
      />
    );
  }

  const columns: TableColumn<SalesOrder>[] = [
    {
      key: 'order_number',
      header: 'Order',
      render: (o) => (
        <button
          type="button"
          onClick={() => navigate(`/orders/${o.id}`)}
          className="font-mono font-semibold text-brand-600 hover:underline"
        >
          {o.order_number}
        </button>
      ),
    },
    { key: 'order_date', header: 'Date', render: (o) => formatDate(o.order_date) },
    {
      key: 'grand_total',
      header: 'Total',
      render: (o) => <span className="font-semibold tabular-nums">{formatCurrency(o.grand_total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/customers')}>
          <ChevronLeftIcon className="w-4 h-4" />
          Back
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">{data.customer_name}</h1>
          <p className="text-xs text-slate-500">
            {data.customer_code} · {[data.city, data.state].filter(Boolean).join(', ')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <Card>
          <div className="text-xs font-medium text-slate-500">Orders</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">{data.order_count}</div>
        </Card>
        <Card>
          <div className="text-xs font-medium text-slate-500">Total Sales</div>
          <div className="text-xl font-semibold text-brand-600 mt-1">
            {formatCurrency(data.total_sales)}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium text-slate-500">Last Order</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {formatDate(data.last_order_date)}
          </div>
        </Card>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">
          Order History
        </h2>
        <Table
          columns={columns}
          data={data.orders}
          emptyMessage="No orders placed for this customer yet."
        />
      </div>
    </div>
  );
}
