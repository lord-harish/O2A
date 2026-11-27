import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supplierService } from '@/services/supplier.service';
import { useToast } from '@/contexts/ToastContext';
import type { Supplier } from '@/types';
import { formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { PlusIcon, TruckIcon } from '@/components/ui/Icons';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function SupplierList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewItem, setViewItem] = useState<Supplier | null>(null);
  const [statusTarget, setStatusTarget] = useState<Supplier | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['suppliers', search, statusFilter],
    queryFn: () =>
      supplierService.getAll({
        search: search || undefined,
        is_active: statusFilter === '' ? undefined : statusFilter === 'active',
        page: 1,
        page_size: 50,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      supplierService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('Supplier status updated');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update status')),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<Supplier>[] = [
    { key: 'supplier_code', header: 'Code', render: (s) => <span className="font-mono font-medium text-slate-900">{s.supplier_code}</span> },
    { key: 'name', header: 'Supplier Name' },
    { key: 'phone', header: 'Phone', render: (s) => s.phone || '-' },
    { key: 'city', header: 'City', render: (s) => s.city || '-' },
    { key: 'gstin', header: 'GSTIN', render: (s) => <span className="font-mono text-xs">{s.gstin || '-'}</span> },
    {
      key: 'is_active',
      header: 'Status',
      render: (s) => <StatusToggle isActive={s.is_active} onToggle={() => setStatusTarget(s)} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (s) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => setViewItem(s)}>
            View
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate(`/suppliers/${s.id}/edit`)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        subtitle="Raw material and packaging vendors"
        breadcrumbs={[{ label: 'Inventory' }, { label: 'Suppliers' }]}
        actions={
          <Button onClick={() => navigate('/suppliers/new')}>
            <PlusIcon className="w-4 h-4" />
            Add Supplier
          </Button>
        }
      />

      <FilterBar label="Filter">
        <SearchInput value={search} onChange={setSearch} placeholder="Search code, name, city..." />
        <div className="w-40">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
          message={getApiErrorMessage(error, 'Failed to load suppliers')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<TruckIcon className="w-5 h-5" />}
          title="No suppliers found"
          description="Add raw material or packaging suppliers."
          action={{ label: 'Add Supplier', onClick: () => navigate('/suppliers/new') }}
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}

      <Modal
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem ? `${viewItem.name} (${viewItem.supplier_code})` : 'Supplier Details'}
      >
        {viewItem && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><dt className="text-slate-500">Status</dt><dd className="font-medium">{viewItem.is_active ? 'Active' : 'Inactive'}</dd></div>
            <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{viewItem.phone || '-'}</dd></div>
            <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{viewItem.email || '-'}</dd></div>
            <div><dt className="text-slate-500">GSTIN</dt><dd className="font-mono font-medium">{viewItem.gstin || '-'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">Address</dt><dd className="font-medium">{viewItem.address || '-'}</dd></div>
            <div><dt className="text-slate-500">City / State</dt><dd className="font-medium">{[viewItem.city, viewItem.state].filter(Boolean).join(', ') || '-'}</dd></div>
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
        title={statusTarget?.is_active ? 'Deactivate Supplier' : 'Activate Supplier'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} "${statusTarget?.name}"?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
