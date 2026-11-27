import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bomService } from '@/services/bom.service';
import { useToast } from '@/contexts/ToastContext';
import type { BOM } from '@/types';
import { getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { LayersIcon, PlusIcon } from '@/components/ui/Icons';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function BomList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [statusTarget, setStatusTarget] = useState<BOM | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['boms', search, statusFilter],
    queryFn: () =>
      bomService.getAll({
        search: search || undefined,
        is_active: statusFilter === '' ? undefined : statusFilter === 'active',
        page: 1,
        page_size: 50,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      bomService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('BOM status updated');
      queryClient.invalidateQueries({ queryKey: ['boms'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update BOM status')),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<BOM>[] = [
    { key: 'bom_code', header: 'BOM Code', render: (b) => <span className="font-mono font-medium text-slate-900">{b.bom_code}</span> },
    { key: 'product_name', header: 'Product', render: (b) => b.product_name || '-' },
    { key: 'batch_size', header: 'Batch Size', render: (b) => <span className="tabular-nums">{b.batch_size} {b.batch_unit}</span> },
    { key: 'expected_output', header: 'Expected Output', render: (b) => <span className="tabular-nums">{b.expected_output} {b.output_unit}</span> },
    { key: 'version', header: 'Version', render: (b) => <Badge variant="info">v{b.version}</Badge> },
    { key: 'items', header: 'Items', render: (b) => `${b.items.length} items` },
    {
      key: 'is_active',
      header: 'Status',
      render: (b) => <StatusToggle isActive={b.is_active} onToggle={() => setStatusTarget(b)} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (b) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/bom/${b.id}`)}>
            View
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate(`/bom/${b.id}/edit`)}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bills of Materials (BOM)"
        subtitle="Standard production recipes linking materials and expected yield"
        breadcrumbs={[{ label: 'Production' }, { label: 'BOM Master' }]}
        actions={
          <Button onClick={() => navigate('/bom/new')}>
            <PlusIcon className="w-4 h-4" />
            Create BOM
          </Button>
        }
      />

      <FilterBar label="Filter">
        <SearchInput value={search} onChange={setSearch} placeholder="Search by product or BOM code..." />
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
          message={getApiErrorMessage(error, 'Failed to load BOMs')}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={<LayersIcon className="w-5 h-5" />}
          title="No BOMs configured"
          description="Create a standard recipe linking raw materials and packaging to a finished product."
          action={{ label: 'Create BOM', onClick: () => navigate('/bom/new') }}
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
        title={statusTarget?.is_active ? 'Deactivate BOM' : 'Activate BOM'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} "${statusTarget?.bom_code}" (v${statusTarget?.version})?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
