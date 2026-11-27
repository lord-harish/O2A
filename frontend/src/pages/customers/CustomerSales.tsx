import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { customerService } from '@/services/customer.service';
import type { SalesOrder } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { CalendarIcon, CreditCardIcon, ShoppingBagIcon } from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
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
      <PageHeader
        title={data.customer_name}
        subtitle={`${data.customer_code} · ${[data.city, data.state].filter(Boolean).join(', ') || 'Customer ledger'}`}
        breadcrumbs={[
          { label: 'Sales' },
          { label: 'Customers', to: '/customers' },
          { label: 'Sales Summary' },
        ]}
        backTo="/customers"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <MetricCard
          label="Total Orders"
          value={data.order_count}
          icon={<ShoppingBagIcon className="w-4 h-4" />}
          tone="brand"
        />
        <MetricCard
          label="Total Sales"
          value={formatCurrency(data.total_sales)}
          icon={<CreditCardIcon className="w-4 h-4" />}
          tone="success"
        />
        <MetricCard
          label="Last Order Date"
          value={formatDate(data.last_order_date)}
          icon={<CalendarIcon className="w-4 h-4" />}
        />
      </div>

      <div className="space-y-2.5">
        <SectionHeader
          title="Order History"
          subtitle="All sales orders recorded for this customer"
        />
        <Table
          columns={columns}
          data={data.orders}
          emptyMessage="No orders placed for this customer yet."
        />
      </div>
    </div>
  );
}
