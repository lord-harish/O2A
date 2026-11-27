import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rawMaterialService } from '@/services/rawMaterial.service';
import { useToast } from '@/contexts/ToastContext';
import type { RawMaterial } from '@/types';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { PackageIcon, PlusIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function RawMaterialList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [statusTarget, setStatusTarget] = useState<RawMaterial | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['raw-materials', search, statusFilter, page],
    queryFn: () =>
      rawMaterialService.getAll({
        search: search || undefined,
        is_active: statusFilter === '' ? undefined : statusFilter === 'active',
        page,
        page_size: 20,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      rawMaterialService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('Raw material status updated');
      queryClient.invalidateQueries({ queryKey: ['raw-materials'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update status')),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<RawMaterial>[] = [
    { key: 'material_code', header: 'Code', render: (m) => <span className="font-mono font-medium text-slate-900">{m.material_code}</span> },
    { key: 'name', header: 'Name' },
    { key: 'category', header: 'Category', render: (m) => m.category || '-' },
    { key: 'base_unit', header: 'Base Unit' },
    { key: 'reorder_level', header: 'Reorder Level', render: (m) => <span className="tabular-nums">{m.reorder_level} {m.base_unit}</span> },
    {
      key: 'is_active',
      header: 'Status',
      render: (m) => <StatusToggle isActive={m.is_active} onToggle={() => setStatusTarget(m)} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (m) => (
        <Button variant="ghost" size="sm" onClick={() => navigate(`/raw-materials/${m.id}/edit`)}>
          Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Raw Materials"
        subtitle="Ingredients, base units, and stock reorder thresholds"
        breadcrumbs={[{ label: 'Inventory' }, { label: 'Raw Materials' }]}
        actions={
          <Button onClick={() => navigate('/raw-materials/new')}>
            <PlusIcon className="w-4 h-4" />
            Add Raw Material
          </Button>
        }
      />

      <FilterBar label="Filter">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search code, name, category..."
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
          message={getApiErrorMessage(error, 'Failed to load raw materials')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<PackageIcon className="w-5 h-5" />}
          title="No raw materials found"
          description="Add ingredients such as flour, cooking oil, and spices."
          action={{ label: 'Add Raw Material', onClick: () => navigate('/raw-materials/new') }}
        />
      ) : (
        <Table columns={columns} data={items} loading={isLoading} />
      )}

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          if (statusTarget) {
            statusMutation.mutate({ id: statusTarget.id, is_active: !statusTarget.is_active });
          }
        }}
        title={statusTarget?.is_active ? 'Deactivate Raw Material' : 'Activate Raw Material'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} "${statusTarget?.name}"?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
