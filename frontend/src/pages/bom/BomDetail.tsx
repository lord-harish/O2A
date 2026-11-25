import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, Pencil } from 'lucide-react';
import { bomService } from '@/services/bom.service';
import { useToast } from '@/contexts/ToastContext';
import type { BOMItem } from '@/types';
import { formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function BomDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirmStatus, setConfirmStatus] = useState(false);

  const { data: bom, isLoading, error } = useQuery({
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

  if (isLoading) return <LoadingSpinner message="Loading BOM details..." />;

  if (error || !bom) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(error, 'BOM not found')}
      </div>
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
    { key: 'material_name', header: 'Material', render: (item) => item.material_name || item.material_id },
    { key: 'quantity', header: 'Quantity', render: (item) => <span className="font-medium">{item.quantity}</span> },
    { key: 'unit', header: 'Unit' },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/bom')}>
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                {bom.product_name || 'BOM'}
              </h1>
              <Badge variant="info">v{bom.version}</Badge>
              <Badge variant={bom.is_active ? 'success' : 'default'}>
                {bom.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <p className="text-xs font-mono text-slate-500 mt-0.5">{bom.bom_code}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate(`/bom/${bom.id}/edit`)}>
            <Pencil className="w-4 h-4" />
            Edit
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={versionMutation.isPending}
            onClick={() => versionMutation.mutate()}
          >
            <Copy className="w-4 h-4" />
            New Version
          </Button>
          <Button
            variant={bom.is_active ? 'danger' : 'primary'}
            size="sm"
            onClick={() => setConfirmStatus(true)}
          >
            {bom.is_active ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      </div>

      <Card title="Recipe Summary">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Batch Size</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">
              {bom.batch_size} {bom.batch_unit}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Expected Output</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">
              {bom.expected_output} {bom.output_unit}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Version</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">Version {bom.version}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Last Updated</dt>
            <dd className="font-medium text-slate-700 mt-0.5">{formatDateTime(bom.updated_at)}</dd>
          </div>
        </dl>
      </Card>

      <div className="space-y-2">
        <h2 className="text-base font-semibold text-slate-900">BOM Ingredients & Packaging</h2>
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
