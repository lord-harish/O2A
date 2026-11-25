import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSearch } from 'lucide-react';
import { auditLogService } from '@/services/dashboard.service';
import type { AuditLog } from '@/types';
import { formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function AuditLogsPage() {
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['audit-logs', actionFilter, entityFilter],
    queryFn: () =>
      auditLogService.getAll({
        action: actionFilter || undefined,
        entity_type: entityFilter || undefined,
        page: 1,
        page_size: 50,
      }),
  });

  const columns: TableColumn<AuditLog>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (log) => formatDateTime(log.timestamp),
    },
    {
      key: 'user_name',
      header: 'User',
      render: (log) => log.user_name || 'System',
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => (
        <Badge
          variant={
            log.action === 'DEACTIVATE'
              ? 'danger'
              : log.action === 'CREATE' || log.action === 'ACTIVATE'
              ? 'success'
              : 'info'
          }
        >
          {log.action}
        </Badge>
      ),
    },
    {
      key: 'entity_type',
      header: 'Entity',
      render: (log) => log.entity_type || '—',
    },
    {
      key: 'new_values',
      header: 'Details',
      render: (log) => (
        <span className="text-xs text-slate-500 font-mono">
          {log.new_values ? JSON.stringify(log.new_values) : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <FileSearch className="w-6 h-6 text-indigo-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
          <p className="text-xs text-slate-500">
            Immutable read-only security and master-data trail
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="w-44">
          <Select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="All Actions"
            options={[
              { value: 'LOGIN', label: 'LOGIN' },
              { value: 'LOGOUT', label: 'LOGOUT' },
              { value: 'CREATE', label: 'CREATE' },
              { value: 'UPDATE', label: 'UPDATE' },
              { value: 'ACTIVATE', label: 'ACTIVATE' },
              { value: 'DEACTIVATE', label: 'DEACTIVATE' },
            ]}
          />
        </div>
        <div className="w-52">
          <Select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="All Entities"
            options={[
              { value: 'USER', label: 'USER' },
              { value: 'CUSTOMER', label: 'CUSTOMER' },
              { value: 'PRODUCT', label: 'PRODUCT' },
              { value: 'RAW_MATERIAL', label: 'RAW_MATERIAL' },
              { value: 'PACKAGING_MATERIAL', label: 'PACKAGING_MATERIAL' },
              { value: 'SUPPLIER', label: 'SUPPLIER' },
              { value: 'BOM', label: 'BOM' },
            ]}
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error)}
        </div>
      )}

      <Table
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        emptyMessage="No audit log entries recorded yet."
      />
    </div>
  );
}
