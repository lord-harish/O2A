import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { auditLogService } from '@/services/dashboard.service';
import type { AuditLog } from '@/types';
import { formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function AuditLogsPage() {
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [entityIdFilter, setEntityIdFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['audit-logs', actionFilter, entityFilter, entityIdFilter, dateFrom, dateTo],
    queryFn: () =>
      auditLogService.getAll({
        action: actionFilter || undefined,
        entity_type: entityFilter || undefined,
        entity_id: entityIdFilter.trim() || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page: 1,
        page_size: 50,
      }),
  });

  const resetFilters = () => {
    setActionFilter('');
    setEntityFilter('');
    setEntityIdFilter('');
    setDateFrom('');
    setDateTo('');
  };

  const hasFilters = Boolean(actionFilter || entityFilter || entityIdFilter || dateFrom || dateTo);

  const columns: TableColumn<AuditLog>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (log) => <span className="font-mono text-xs">{formatDateTime(log.timestamp)}</span>,
    },
    {
      key: 'user_name',
      header: 'Actor / User',
      render: (log) => <span className="font-medium text-slate-900">{log.user_name || 'System'}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => (
        <Badge
          dot
          variant={
            log.action.includes('CANCEL') || log.action.includes('REJECT') || log.action.includes('FAILED') || log.action === 'DEACTIVATE'
              ? 'danger'
              : log.action.includes('POST') || log.action.includes('APPROVE') || log.action === 'CREATE' || log.action === 'ACTIVATE'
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
      header: 'Entity / Reference',
      render: (log) => (
        <div>
          <div className="font-semibold text-slate-900 text-xs">{log.entity_type || '-'}</div>
          {log.entity_id && (
            <div className="text-[11px] font-mono text-slate-500">{log.entity_id.slice(0, 12)}...</div>
          )}
        </div>
      ),
    },
    {
      key: 'old_values',
      header: 'Before',
      sortable: false,
      render: (log) => (
        <span className="text-xs text-slate-500 font-mono block max-w-xs truncate">
          {log.old_values ? JSON.stringify(log.old_values) : '-'}
        </span>
      ),
    },
    {
      key: 'new_values',
      header: 'After',
      sortable: false,
      render: (log) => (
        <span className="text-xs text-slate-700 font-mono block max-w-xs truncate">
          {log.new_values ? JSON.stringify(log.new_values) : '-'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Trail Viewer"
        subtitle="Immutable read-only operational, financial, and authentication log"
        breadcrumbs={[{ label: 'Audit' }, { label: 'Audit Trail' }]}
        badge={<Badge variant="default" dot>{data?.total ?? 0} Events</Badge>}
      />

      <FilterBar
        label="Filters"
        actions={
          hasFilters ? (
            <Button size="sm" variant="ghost" onClick={resetFilters}>
              Clear
            </Button>
          ) : undefined
        }
      >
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
              { value: 'INVOICE_POSTED', label: 'INVOICE_POSTED' },
              { value: 'DISPATCH_POSTED', label: 'DISPATCH_POSTED' },
              { value: 'PAYMENT_POSTED', label: 'PAYMENT_POSTED' },
              { value: 'PAYMENT_ALLOCATED', label: 'PAYMENT_ALLOCATED' },
              { value: 'PAYMENT_CANCELLED', label: 'PAYMENT_CANCELLED' },
              { value: 'CREDIT_NOTE_POSTED', label: 'CREDIT_NOTE_POSTED' },
              { value: 'PRODUCTION_POSTED', label: 'PRODUCTION_POSTED' },
              { value: 'PURCHASE_POSTED', label: 'PURCHASE_POSTED' },
              { value: 'MONTH_END_RECONCILED', label: 'MONTH_END_RECONCILED' },
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="All Entities"
            options={[
              { value: 'USER', label: 'USER' },
              { value: 'CUSTOMER', label: 'CUSTOMER' },
              { value: 'PRODUCT', label: 'PRODUCT' },
              { value: 'SALES_ORDER', label: 'SALES_ORDER' },
              { value: 'INVOICE', label: 'INVOICE' },
              { value: 'DISPATCH', label: 'DISPATCH' },
              { value: 'PAYMENT', label: 'PAYMENT' },
              { value: 'CREDIT_NOTE', label: 'CREDIT_NOTE' },
              { value: 'PURCHASE', label: 'PURCHASE' },
              { value: 'PRODUCTION_RUN', label: 'PRODUCTION_RUN' },
              { value: 'BOM', label: 'BOM' },
              { value: 'MONTH_END', label: 'MONTH_END' },
              { value: 'REPORT', label: 'REPORT' },
            ]}
          />
        </div>
        <div className="w-44">
          <Input
            placeholder="Entity ID (exact)"
            value={entityIdFilter}
            onChange={(e) => setEntityIdFilter(e.target.value)}
          />
        </div>
        <div className="w-36">
          <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div className="w-36">
          <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </FilterBar>

      {error && (
        <ErrorAlert
          title="Unable to load audit logs"
          message={getApiErrorMessage(error, 'Failed to load audit logs')}
          onRetry={() => void refetch()}
        />
      )}

      <Table
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        emptyMessage="No audit log entries match your filters."
      />
    </div>
  );
}
