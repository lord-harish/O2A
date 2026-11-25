import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Pencil, Plus } from 'lucide-react';
import { packagingMaterialService } from '@/services/packagingMaterial.service';
import { useToast } from '@/contexts/ToastContext';
import type { PackagingMaterial } from '@/types';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { StatusToggle } from '@/components/ui/StatusToggle';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function PackagingMaterialList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [statusTarget, setStatusTarget] = useState<PackagingMaterial | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['packaging-materials', search, statusFilter],
    queryFn: () =>
      packagingMaterialService.getAll({
        search: search || undefined,
        is_active: statusFilter === '' ? undefined : statusFilter === 'active',
        page: 1,
        page_size: 50,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      packagingMaterialService.updateStatus(id, is_active),
    onSuccess: () => {
      toast.success('Packaging material status updated');
      queryClient.invalidateQueries({ queryKey: ['packaging-materials'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setStatusTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update status')),
  });

  const items = data?.items ?? [];

  const columns: TableColumn<PackagingMaterial>[] = [
    { key: 'material_code', header: 'Code', render: (m) => <span className="font-mono font-medium text-slate-900">{m.material_code}</span> },
    { key: 'name', header: 'Name' },
    { key: 'base_unit', header: 'Base Unit' },
    { key: 'reorder_level', header: 'Reorder Level', render: (m) => `${m.reorder_level} ${m.base_unit}` },
    {
      key: 'is_active',
      header: 'Status',
      render: (m) => <StatusToggle isActive={m.is_active} onToggle={() => setStatusTarget(m)} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (m) => (
        <Button variant="ghost" size="sm" onClick={() => navigate(`/packaging-materials/${m.id}/edit`)}>
          <Pencil className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Box className="w-6 h-6 text-indigo-600" />
          <h1 className="text-2xl font-bold text-slate-900">Packaging Materials</h1>
        </div>
        <Button onClick={() => navigate('/packaging-materials/new')}>
          <Plus className="w-4 h-4" />
          Add Packaging Material
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Search code or name..." />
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
          {getApiErrorMessage(error, 'Failed to load packaging materials')}
        </div>
      )}

      {!isLoading && items.length === 0 ? (
        <EmptyState
          icon={Box}
          title="No packaging materials found"
          description="Add pouches, cartons, labels, and other packaging items."
          action={{ label: '+ Add Packaging Material', onClick: () => navigate('/packaging-materials/new') }}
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
        title={statusTarget?.is_active ? 'Deactivate Packaging Material' : 'Activate Packaging Material'}
        message={`Are you sure you want to ${statusTarget?.is_active ? 'deactivate' : 'activate'} "${statusTarget?.name}"?`}
        confirmText={statusTarget?.is_active ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
