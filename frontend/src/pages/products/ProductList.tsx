import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productService } from '@/services/product.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { Product } from '@/types';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { LayersIcon, PlusIcon } from '@/components/ui/Icons';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function ProductList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [viewItem, setViewItem] = useState<Product | null>(null);
  const [statusTarget, setStatusTarget] = useState<Product | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['products', search, statusFilter, page],
    queryFn: () =>
      productService.getAll({
        search: search || undefined,
        is_active: statusFilter === '' ? undefined : statusFilter === 'active',
        page,
        page_size: 20,
      }),
  });

  const { data: priceHistory } = useQuery({
    queryKey: ['product-prices', viewItem?.id],
    queryFn: () => productService.getPrices(viewItem!.id),
    enabled: Boolean(viewItem),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      productService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('Product status updated');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update product status')),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const columns: TableColumn<Product>[] = [
    { key: 'product_code', header: 'Code', render: (p) => <span className="font-mono font-medium text-slate-900">{p.product_code}</span> },
    { key: 'name', header: 'Product' },
    { key: 'pack_size', header: 'Pack Size', render: (p) => p.pack_size || '-' },
    { key: 'selling_price', header: 'Price', render: (p) => <span className="font-medium tabular-nums">{formatCurrency(p.selling_price)}</span> },
    { key: 'gst_rate', header: 'GST', render: (p) => <span className="tabular-nums">{p.gst_rate}%</span> },
    { key: 'hsn_code', header: 'HSN', render: (p) => <span className="font-mono text-xs">{p.hsn_code || '-'}</span> },
    {
      key: 'is_active',
      header: 'Status',
      render: (p) => (
        <StatusToggle
          isActive={p.is_active}
          onToggle={isAdmin ? () => setStatusTarget(p) : undefined}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (p) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setViewItem(p)}>
            View
          </Button>
          {isAdmin && (
            <Button variant="ghost" size="sm" onClick={() => navigate(`/products/${p.id}/edit`)}>
              Edit
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        subtitle="Finished snack SKUs, pack sizes, HSN codes, and GST rates"
        breadcrumbs={[{ label: 'Inventory' }, { label: 'Products' }]}
        actions={
          isAdmin ? (
            <Button onClick={() => navigate('/products/new')}>
              <PlusIcon className="w-4 h-4" />
              Add Product
            </Button>
          ) : undefined
        }
      />

      <FilterBar label="Filter">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search product code, name, HSN..."
        />
        <div className="w-40">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            placeholder="All Statuses"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
      </FilterBar>

      {error && (
        <ErrorAlert
          message={getApiErrorMessage(error, 'Failed to load products')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<LayersIcon className="w-5 h-5" />}
          title="No products found"
          description="Adjust your search or add a finished good product."
          action={isAdmin ? { label: 'Add Product', onClick: () => navigate('/products/new') } : undefined}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((p) => (
              <div key={p.id} className="bg-white rounded-md border border-slate-300/80 p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{p.product_code}</div>
                    <div className="text-base font-semibold text-slate-900">{p.name}</div>
                  </div>
                  <StatusToggle isActive={p.is_active} onToggle={isAdmin ? () => setStatusTarget(p) : undefined} />
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600 tabular-nums">
                  <span className="font-semibold text-slate-900">{formatCurrency(p.selling_price)}</span>
                  <span>{p.pack_size || '-'}</span>
                  <span>GST {p.gst_rate}%</span>
                </div>
                <div className="pt-2 flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setViewItem(p)}>View</Button>
                  {isAdmin && (
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/products/${p.id}/edit`)}>Edit</Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block">
            <Table columns={columns} data={items} loading={isLoading} />
          </div>

          {total > 20 && (
            <div className="flex items-center justify-between text-sm text-slate-600 tabular-nums">
              <span>Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, total)} of {total}</span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="secondary" size="sm" disabled={page * 20 >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem ? `${viewItem.name} (${viewItem.product_code})` : 'Product Details'}
        size="lg"
      >
        {viewItem && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm tabular-nums">
              <div><dt className="text-slate-500">Pack Size</dt><dd className="font-medium">{viewItem.pack_size || '-'}</dd></div>
              <div><dt className="text-slate-500">Selling Price</dt><dd className="font-medium">{formatCurrency(viewItem.selling_price)}</dd></div>
              <div><dt className="text-slate-500">GST Rate</dt><dd className="font-medium">{viewItem.gst_rate}%</dd></div>
              <div><dt className="text-slate-500">HSN Code</dt><dd className="font-mono font-medium">{viewItem.hsn_code || '-'}</dd></div>
              <div><dt className="text-slate-500">Category</dt><dd className="font-medium">{viewItem.category || '-'}</dd></div>
              <div><dt className="text-slate-500">Status</dt><dd className="font-medium">{viewItem.is_active ? 'Active' : 'Inactive'}</dd></div>
            </dl>
            {priceHistory && priceHistory.length > 0 && (
              <div className="border-t border-slate-200 pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Price History
                </h4>
                <div className="space-y-1.5 text-xs tabular-nums">
                  {priceHistory.map((ph) => (
                    <div key={ph.id} className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-md border border-slate-200">
                      <span className="font-medium text-slate-900">{formatCurrency(ph.price)}</span>
                      <span className="text-slate-500">
                        From {formatDate(ph.effective_from)}
                        {ph.effective_to ? ` to ${formatDate(ph.effective_to)}` : ''}
                      </span>
                      <span className={ph.is_active ? 'text-emerald-600 font-medium' : 'text-slate-400'}>
                        {ph.is_active ? 'Current' : 'Historical'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          if (statusTarget) {
            statusMutation.mutate({ id: statusTarget.id, is_active: !statusTarget.is_active });
          }
        }}
        title={statusTarget?.is_active ? 'Deactivate Product' : 'Activate Product'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} "${statusTarget?.name}"?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
