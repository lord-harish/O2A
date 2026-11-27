import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { invoiceService } from '@/services/sales.service';
import { useToast } from '@/contexts/ToastContext';
import type { Invoice } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { DownloadIcon, FileTextIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function InvoiceList() {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['invoices', search, statusFilter],
    queryFn: () =>
      invoiceService.getAll({
        search: search || undefined,
        status: statusFilter || undefined,
        page: 1,
        page_size: 50,
      }),
  });

  const handleDownloadPdf = async (inv: Invoice) => {
    try {
      const blob = await invoiceService.downloadPdf(inv.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.invoice_number.replace(/\//g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to download PDF'));
    }
  };

  const items = data?.items ?? [];

  const columns: TableColumn<Invoice>[] = [
    {
      key: 'invoice_number',
      header: 'Invoice #',
      render: (inv) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/invoices/${inv.id}`);
          }}
          className="font-mono font-semibold text-brand-600 hover:underline"
        >
          {inv.invoice_number}
        </button>
      ),
    },
    {
      key: 'customer_name',
      header: 'Customer',
      render: (inv) => <span className="font-medium text-slate-900">{inv.customer_name || '-'}</span>,
    },
    {
      key: 'order_number',
      header: 'Order',
      render: (inv) => <span className="font-mono text-xs">{inv.order_number || '-'}</span>,
    },
    { key: 'invoice_date', header: 'Date', render: (inv) => formatDate(inv.invoice_date) },
    { key: 'place_of_supply', header: 'Place of Supply' },
    {
      key: 'grand_total',
      header: 'Total',
      className: 'text-right',
      render: (inv) => <span className="font-semibold tabular-nums">{formatCurrency(inv.grand_total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => <OrderStatusBadge status={inv.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      className: 'text-right',
      render: (inv) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button variant="secondary" size="sm" onClick={() => navigate(`/invoices/${inv.id}`)}>
            View
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void handleDownloadPdf(inv)} title="Download PDF">
            <DownloadIcon className="w-3.5 h-3.5" />
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="GST Invoices"
        subtitle="Generated from approved sales orders with financial-year sequential numbering"
        breadcrumbs={[{ label: 'Sales' }, { label: 'Invoices' }]}
      />

      <FilterBar label="Filter">
        <div className="w-full sm:w-64">
          <SearchInput value={search} onChange={setSearch} placeholder="Search invoice number..." />
        </div>
        <div className="w-40">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { value: 'POSTED', label: 'Posted' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
          />
        </div>
      </FilterBar>

      {error && (
        <ErrorAlert
          title="Unable to load invoices"
          message={getApiErrorMessage(error, 'Failed to load invoices')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<FileTextIcon className="w-5 h-5" />}
          title="No invoices generated"
          description="Approve a sales order and generate its tax invoice to see billing documents here."
          action={{ label: 'View Sales Orders', onClick: () => navigate('/orders') }}
        />
      ) : (
        <Table
          columns={columns}
          data={items}
          loading={isLoading}
          onRowClick={(inv) => navigate(`/invoices/${inv.id}`)}
        />
      )}
    </div>
  );
}
