import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Eye, Pencil, Plus } from 'lucide-react';
import { bomService } from '@/services/bom.service';
import { useToast } from '@/contexts/ToastContext';
import type { BOM } from '@/types';
import { getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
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

  const { data, isLoading, error } = useQuery({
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
    { key: 'product_name', header: 'Product', render: (b) => b.product_name || '—' },
    { key: 'batch_size', header: 'Batch Size', render: (b) => `${b.batch_size} ${b.batch_unit}` },
    { key: 'expected_output', header: 'Expected Output', render: (b) => `${b.expected_output} ${b.output_unit}` },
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
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/bom/${b.id}`)} title="View BOM">
            <Eye className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate(`/bom/${b.id}/edit`)} title="Edit BOM">
            <Pencil className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl font-bold text-slate-900">Bills of Materials (BOM)</h1>
        </div>
        <Button onClick={() => navigate('/bom/new')}>
          <Plus className="w-4 h-4" />
          Create BOM
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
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
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load BOMs')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No BOMs found"
          description="Create a standard recipe linking raw materials and packaging to a finished product."
          action={{ label: '+ Create BOM', onClick: () => navigate('/bom/new') }}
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
