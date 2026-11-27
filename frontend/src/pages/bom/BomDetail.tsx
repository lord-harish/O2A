import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bomService } from '@/services/bom.service';
import { useToast } from '@/contexts/ToastContext';
import type { BOMItem } from '@/types';
import { formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DetailSection } from '@/components/ui/DetailSection';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { LayersIcon } from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function BomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirmStatus, setConfirmStatus] = useState(false);

  const { data: bom, isLoading, error, refetch } = useQuery({
    queryKey: ['bom', id],
    queryFn: () => bomService.getById(id!),
    enabled: Boolean(id),
  });

  const statusMutation = useMutation({
    mutationFn: (is_active: boolean) => bomService.updateStatus(id!, is_active),
    onSuccess: () => {
      toast.success('BOM status updated');
      queryClient.invalidateQueries({ queryKey: ['bom', id] });
      queryClient.invalidateQueries({ queryKey: ['boms'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setConfirmStatus(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update BOM status')),
  });

  const versionMutation = useMutation({
    mutationFn: () => bomService.createVersion(id!),
    onSuccess: (newBom) => {
      toast.success(`Created BOM version v${newBom.version}`);
      queryClient.invalidateQueries({ queryKey: ['boms'] });
      navigate(`/bom/${newBom.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to create new version')),
  });

  if (isLoading) return <DetailSkeleton />;

  if (error || !bom) {
    return (
      <ErrorAlert
        title="BOM not found"
        message={getApiErrorMessage(error, 'Failed to load BOM details')}
        onRetry={() => void refetch()}
      />
    );
  }

  const columns: TableColumn<BOMItem>[] = [
    {
      key: 'material_type',
      header: 'Type',
      render: (item) => (
        <Badge variant={item.material_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
          {item.material_type === 'RAW_MATERIAL' ? 'Raw Material' : 'Packaging'}
        </Badge>
      ),
    },
    { key: 'material_name', header: 'Material', render: (item) => <span className="font-medium text-slate-900">{item.material_name || item.material_id}</span> },
    { key: 'quantity', header: 'Standard Quantity / Batch', className: 'text-right', render: (item) => <span className="font-semibold">{item.quantity}</span> },
    { key: 'unit', header: 'Unit' },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title={`${bom.product_name || 'BOM'} (${bom.bom_code})`}
        subtitle={`Standard recipe specification | Last updated ${formatDateTime(bom.updated_at)}`}
        breadcrumbs={[
          { label: 'Production', to: '/bom' },
          { label: 'BOM Master', to: '/bom' },
          { label: bom.bom_code },
        ]}
        backTo="/bom"
        badge={
          <div className="flex items-center gap-1.5">
            <Badge variant="info">v{bom.version}</Badge>
            <Badge dot variant={bom.is_active ? 'success' : 'default'}>
              {bom.is_active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate(`/bom/${bom.id}/edit`)}>
              Edit
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={versionMutation.isPending}
              onClick={() => versionMutation.mutate()}
            >
              New Version
            </Button>
            <Button
              variant={bom.is_active ? 'danger' : 'primary'}
              size="sm"
              onClick={() => setConfirmStatus(true)}
            >
              {bom.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MetricCard label="Batch Size" value={`${bom.batch_size} ${bom.batch_unit}`} tone="brand" icon={<LayersIcon className="w-4 h-4" />} />
        <MetricCard label="Expected Output" value={`${bom.expected_output} ${bom.output_unit}`} tone="success" />
        <MetricCard label="Recipe Version" value={`v${bom.version}`} tone="neutral" />
        <MetricCard label="Ingredients" value={`${bom.items.length} items`} tone="neutral" />
      </div>

      <DetailSection
        title="Recipe Summary"
        columns={2}
        fields={[
          { label: 'BOM Code', value: bom.bom_code, mono: true },
          { label: 'Finished Product', value: bom.product_name || '-' },
          { label: 'Batch Size', value: `${bom.batch_size} ${bom.batch_unit}` },
          { label: 'Expected Output', value: `${bom.expected_output} ${bom.output_unit}` },
        ]}
      />

      <div className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          BOM Ingredients & Packaging
        </h2>
        <Table columns={columns} data={bom.items} />
      </div>

      <ConfirmDialog
        isOpen={confirmStatus}
        onClose={() => setConfirmStatus(false)}
        onConfirm={() => statusMutation.mutate(!bom.is_active)}
        title={bom.is_active ? 'Deactivate BOM' : 'Activate BOM'}
        message={
          bom.is_active
            ? `Deactivate "${bom.bom_code}" (v${bom.version})?`
            : `Activating "${bom.bom_code}" (v${bom.version}) will supersede any other active BOM version for this product.`
        }
        confirmText={bom.is_active ? 'Deactivate' : 'Activate'}
        variant={bom.is_active ? 'danger' : 'warning'}
        loading={statusMutation.isPending}
      />
    </div>
  );
}
