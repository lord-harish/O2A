import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerService } from '@/services/customer.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { Customer } from '@/types';
import { formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { PlusIcon, UsersIcon } from '@/components/ui/Icons';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function CustomerList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [viewItem, setViewItem] = useState<Customer | null>(null);
  const [statusTarget, setStatusTarget] = useState<Customer | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['customers', search, typeFilter, statusFilter, page],
    queryFn: () =>
      customerService.getAll({
        search: search || undefined,
        type: typeFilter || undefined,
        is_active:
          statusFilter === '' ? undefined : statusFilter === 'active',
        page,
        page_size: 20,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      customerService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('Customer status updated');
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update status')),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const columns: TableColumn<Customer>[] = [
    { key: 'customer_code', header: 'Code', render: (c) => <span className="font-mono font-medium text-slate-900">{c.customer_code}</span> },
    { key: 'name', header: 'Name' },
    {
      key: 'type',
      header: 'Type',
      render: (c) => (
        <Badge variant={c.type === 'DISTRIBUTOR' ? 'info' : 'default'}>
          {c.type}
        </Badge>
      ),
    },
    { key: 'phone', header: 'Phone', render: (c) => c.phone || '-' },
    { key: 'city', header: 'City', render: (c) => c.city || '-' },
    {
      key: 'is_active',
      header: 'Status',
      render: (c) => (
        <StatusToggle
          isActive={c.is_active}
          onToggle={isAdmin ? () => setStatusTarget(c) : undefined}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setViewItem(c)}>
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/customers/${c.id}/sales`)}
          >
            Sales
          </Button>
          {isAdmin && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/customers/${c.id}/edit`)}
            >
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
        title="Customers"
        subtitle="Retailer and distributor accounts for GST billing"
        breadcrumbs={[{ label: 'Sales' }, { label: 'Customers' }]}
        actions={
          isAdmin ? (
            <Button onClick={() => navigate('/customers/new')}>
              <PlusIcon className="w-4 h-4" />
              Add Customer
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
          placeholder="Search code, name, phone, city..."
        />
        <div className="w-44">
          <Select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            placeholder="All Types"
            options={[
              { value: 'RETAILER', label: 'Retailer' },
              { value: 'DISTRIBUTOR', label: 'Distributor' },
            ]}
          />
        </div>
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
          message={getApiErrorMessage(error, 'Failed to load customers')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<UsersIcon className="w-5 h-5" />}
          title="No customers found"
          description="Adjust your search criteria or add your first customer."
          action={
            isAdmin
              ? { label: 'Add Customer', onClick: () => navigate('/customers/new') }
              : undefined
          }
        />
      ) : (
        <>
          {/* Mobile card list */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((c) => (
              <div key={c.id} className="bg-white rounded-md border border-slate-300/80 p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{c.customer_code}</div>
                    <div className="text-base font-semibold text-slate-900">{c.name}</div>
                  </div>
                  <StatusToggle
                    isActive={c.is_active}
                    onToggle={isAdmin ? () => setStatusTarget(c) : undefined}
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Badge variant={c.type === 'DISTRIBUTOR' ? 'info' : 'default'}>{c.type}</Badge>
                  <span>{c.city || 'No city'}</span>
                  {c.phone && <span>· {c.phone}</span>}
                </div>
                <div className="pt-2 flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setViewItem(c)}>
                    View
                  </Button>
                  {isAdmin && (
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/customers/${c.id}/edit`)}>
                      Edit
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop data table */}
          <div className="hidden md:block">
            <Table columns={columns} data={items} loading={isLoading} />
          </div>

          {total > 20 && (
            <div className="flex items-center justify-between text-sm text-slate-600 tabular-nums">
              <span>
                Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, total)} of {total}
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

      <Modal
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem ? `${viewItem.name} (${viewItem.customer_code})` : 'Customer Details'}
      >
        {viewItem && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-500">Type</dt><dd className="font-medium">{viewItem.type}</dd></div>
            <div><dt className="text-slate-500">Status</dt><dd className="font-medium">{viewItem.is_active ? 'Active' : 'Inactive'}</dd></div>
            <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{viewItem.phone || '-'}</dd></div>
            <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{viewItem.email || '-'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">Address</dt><dd className="font-medium">{viewItem.address || '-'}</dd></div>
            <div><dt className="text-slate-500">City / State</dt><dd className="font-medium">{[viewItem.city, viewItem.state].filter(Boolean).join(', ') || '-'}</dd></div>
            <div><dt className="text-slate-500">Pincode</dt><dd className="font-medium">{viewItem.pincode || '-'}</dd></div>
            <div><dt className="text-slate-500">GSTIN</dt><dd className="font-mono font-medium">{viewItem.gstin || '-'}</dd></div>
            <div><dt className="text-slate-500">Created</dt><dd className="font-medium">{formatDate(viewItem.created_at)}</dd></div>
          </dl>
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
        title={statusTarget?.is_active ? 'Deactivate Customer' : 'Activate Customer'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} "${statusTarget?.name}"?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
