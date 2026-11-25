import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, FileText } from 'lucide-react';
import { invoiceService } from '@/services/sales.service';
import { useToast } from '@/contexts/ToastContext';
import type { Invoice } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function InvoiceList() {
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, error } = useQuery({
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
          onClick={() => navigate(`/invoices/${inv.id}`)}
          className="font-mono font-semibold text-indigo-600 hover:underline"
        >
          {inv.invoice_number}
        </button>
      ),
    },
    { key: 'customer_name', header: 'Customer', render: (inv) => inv.customer_name || '—' },
    { key: 'order_number', header: 'Order', render: (inv) => <span className="font-mono text-xs">{inv.order_number || '—'}</span> },
    { key: 'invoice_date', header: 'Date', render: (inv) => formatDate(inv.invoice_date) },
    { key: 'place_of_supply', header: 'Place of Supply' },
    {
      key: 'grand_total',
      header: 'Total',
      render: (inv) => <span className="font-semibold">{formatCurrency(inv.grand_total)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => <OrderStatusBadge status={inv.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (inv) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/invoices/${inv.id}`)} title="View Invoice">
            <Eye className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void handleDownloadPdf(inv)} title="Download PDF">
            <Download className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <FileText className="w-6 h-6 text-indigo-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">GST Invoices</h1>
          <p className="text-xs text-slate-500">
            Generated from approved sales orders with financial-year sequential numbering
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search invoice number..." />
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
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load invoices')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices yet"
          description="Approve a sales order and generate its GST invoice."
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}
    </div>
  );
}
