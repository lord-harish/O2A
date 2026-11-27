import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { inventoryService } from '@/services/production.service';
import type { InventoryBalance, StockLedgerRow, StockReconciliationItem } from '@/types';
import { formatCurrency, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClipboardListIcon,
  PackageIcon,
} from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function InventoryLedgerPage() {
  const [tab, setTab] = useState<'balances' | 'ledger' | 'reconciliation'>('balances');
  const [itemType, setItemType] = useState('');
  const [movementType, setMovementType] = useState('');

  const { data: balances, isLoading: loadingBalances, error: balError, refetch } = useQuery({
    queryKey: ['inventory-balances', itemType],
    queryFn: () => inventoryService.getBalances(itemType || undefined),
  });

  const { data: ledger, isLoading: loadingLedger } = useQuery({
    queryKey: ['inventory-ledger', itemType, movementType],
    queryFn: () =>
      inventoryService.getLedger({
        item_type: itemType || undefined,
        movement_type: movementType || undefined,
      }),
    enabled: tab === 'ledger',
  });

  const { data: recon, isLoading: loadingRecon } = useQuery({
    queryKey: ['inventory-reconciliation'],
    queryFn: inventoryService.reconcile,
    enabled: tab === 'reconciliation',
  });

  const healthStats = useMemo(() => {
    const list = balances ?? [];
    let healthy = 0;
    let low = 0;
    let totalVal = 0;
    for (const b of list) {
      if (b.is_low_stock) low += 1;
      else healthy += 1;
      totalVal += (b.display_quantity || 0) * (b.display_unit_cost || 0);
    }
    return { total: list.length, healthy, low, totalVal };
  }, [balances]);

  const balanceCols: TableColumn<InventoryBalance>[] = [
    { key: 'item_code', header: 'Code', render: (b) => <span className="font-mono font-semibold text-slate-900">{b.item_code}</span> },
    { key: 'item_name', header: 'Item', render: (b) => <span className="font-medium text-slate-900">{b.item_name}</span> },
    {
      key: 'item_type',
      header: 'Category',
      render: (b) => (
        <Badge variant={b.item_type === 'FINISHED_GOOD' ? 'success' : b.item_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
          {b.item_type.replace(/_/g, ' ')}
        </Badge>
      ),
    },
    {
      key: 'display_quantity',
      header: 'Current Balance',
      className: 'text-right',
      render: (b) => <span className="font-bold text-slate-900">{b.display_quantity} {b.display_unit}</span>,
    },
    {
      key: 'reorder_level',
      header: 'Reorder Level',
      className: 'text-right',
      render: (b) => <span className="text-slate-600">{b.reorder_level} {b.display_unit}</span>,
    },
    {
      key: 'display_unit_cost',
      header: 'WAC Rate',
      className: 'text-right',
      render: (b) => `${formatCurrency(b.display_unit_cost)} / ${b.display_unit}`,
    },
    {
      key: 'is_low_stock',
      header: 'Status',
      render: (b) =>
        b.is_low_stock ? (
          <Badge variant="danger" dot>Low Stock</Badge>
        ) : (
          <Badge variant="success" dot>Healthy</Badge>
        ),
    },
  ];

  const ledgerCols: TableColumn<StockLedgerRow>[] = [
    { key: 'date', header: 'Date', render: (r) => <span className="font-mono text-xs">{formatDateTime(r.date)}</span> },
    { key: 'item_name', header: 'Item', render: (r) => `${r.item_code} - ${r.item_name}` },
    { key: 'reference', header: 'Reference', render: (r) => <span className="font-mono text-xs font-semibold text-brand-600">{r.reference}</span> },
    { key: 'movement_type', header: 'Movement', render: (r) => <Badge>{r.movement_type}</Badge> },
    {
      key: 'qty_in',
      header: 'Qty In',
      className: 'text-right',
      render: (r) => (r.qty_in > 0 ? <span className="text-emerald-700 font-semibold">+{r.qty_in} {r.unit}</span> : '-'),
    },
    {
      key: 'qty_out',
      header: 'Qty Out',
      className: 'text-right',
      render: (r) => (r.qty_out > 0 ? <span className="text-red-700 font-semibold">-{r.qty_out} {r.unit}</span> : '-'),
    },
    {
      key: 'running_balance',
      header: 'Balance',
      className: 'text-right',
      render: (r) => <span className="font-mono font-bold">{r.running_balance} {r.unit}</span>,
    },
    { key: 'user_name', header: 'User', render: (r) => r.user_name || 'System' },
  ];

  const reconCols: TableColumn<StockReconciliationItem>[] = [
    { key: 'item_code', header: 'Code', render: (r) => <span className="font-mono">{r.item_code}</span> },
    { key: 'item_name', header: 'Item' },
    { key: 'ledger_balance', header: 'Ledger Balance', className: 'text-right', render: (r) => `${r.ledger_balance} ${r.unit}` },
    { key: 'cached_balance', header: 'Stored Balance', className: 'text-right', render: (r) => `${r.cached_balance} ${r.unit}` },
    { key: 'difference', header: 'Difference', className: 'text-right', render: (r) => `${r.difference} ${r.unit}` },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge dot variant={r.status === 'OK' ? 'success' : 'danger'}>{r.status}</Badge>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory and Stock Ledger"
        subtitle="Unified movement ledger across Raw Materials, Packaging Materials, and Finished Goods"
        breadcrumbs={[{ label: 'Inventory' }, { label: 'Stock Ledger' }]}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Tracked SKUs"
          value={healthStats.total}
          context="Active inventory items"
          tone="brand"
          icon={<PackageIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Healthy Stock"
          value={healthStats.healthy}
          context="Above reorder threshold"
          tone="success"
          icon={<CheckCircleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Low Stock Alerts"
          value={healthStats.low}
          delta={healthStats.low > 0 ? 'Reorder Needed' : 'Optimal'}
          deltaTone={healthStats.low > 0 ? 'negative' : 'positive'}
          tone={healthStats.low > 0 ? 'danger' : 'success'}
          icon={<AlertTriangleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Estimated Stock Value"
          value={formatCurrency(healthStats.totalVal)}
          context="Weighted average valuation"
          tone="neutral"
          icon={<ClipboardListIcon className="w-4 h-4" />}
        />
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-300/80 pb-2">
        {[
          { key: 'balances', label: 'Current Balances' },
          { key: 'ledger', label: 'Stock Ledger' },
          { key: 'reconciliation', label: 'Reconciliation' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-wide transition-colors ${
              tab === t.key
                ? 'bg-brand-600 text-white'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'reconciliation' && (
        <FilterBar label="Filter">
          <div className="w-48">
            <Select
              value={itemType}
              onChange={(e) => setItemType(e.target.value)}
              placeholder="All Item Types"
              options={[
                { value: 'RAW_MATERIAL', label: 'Raw Materials' },
                { value: 'PACKAGING', label: 'Packaging' },
                { value: 'FINISHED_GOOD', label: 'Finished Goods' },
              ]}
            />
          </div>
          {tab === 'ledger' && (
            <div className="w-52">
              <Select
                value={movementType}
                onChange={(e) => setMovementType(e.target.value)}
                placeholder="All Movement Types"
                options={[
                  { value: 'OPENING_BALANCE', label: 'OPENING_BALANCE' },
                  { value: 'PURCHASE_RECEIPT', label: 'PURCHASE_RECEIPT' },
                  { value: 'PRODUCTION_ISSUE', label: 'PRODUCTION_ISSUE' },
                  { value: 'PRODUCTION_WASTAGE', label: 'PRODUCTION_WASTAGE' },
                  { value: 'PRODUCTION_OUTPUT', label: 'PRODUCTION_OUTPUT' },
                  { value: 'DISPATCH', label: 'DISPATCH' },
                ]}
              />
            </div>
          )}
        </FilterBar>
      )}

      {balError && (
        <ErrorAlert
          title="Unable to load stock balances"
          message={getApiErrorMessage(balError)}
          onRetry={() => void refetch()}
        />
      )}

      {tab === 'balances' && (
        <Table columns={balanceCols} data={balances ?? []} loading={loadingBalances} rowKey={(r) => `${r.item_type}-${r.item_id}`} />
      )}
      {tab === 'ledger' && (
        <Table columns={ledgerCols} data={ledger ?? []} loading={loadingLedger} emptyMessage="No ledger movements found." />
      )}
      {tab === 'reconciliation' && (
        <Table columns={reconCols} data={recon ?? []} loading={loadingRecon} rowKey={(r) => `${r.item_type}-${r.item_id}`} />
      )}
    </div>
  );
}
