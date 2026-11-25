import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { inventoryService } from '@/services/production.service';
import type { InventoryBalance, StockLedgerRow, StockReconciliationItem } from '@/types';
import { formatCurrency, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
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

  const balanceCols: TableColumn<InventoryBalance>[] = [
    { key: 'item_code', header: 'Code', render: (b) => <span className="font-mono font-medium">{b.item_code}</span> },
    { key: 'item_name', header: 'Item' },
    {
      key: 'item_type',
      header: 'Category',
      render: (b) => (
        <Badge variant={b.item_type === 'FINISHED_GOOD' ? 'success' : b.item_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
          {b.item_type}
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
          <Badge variant="danger">Low Stock</Badge>
        ) : (
          <Badge variant="success">Healthy</Badge>
        ),
    },
  ];

  const ledgerCols: TableColumn<StockLedgerRow>[] = [
    { key: 'date', header: 'Date', render: (r) => formatDateTime(r.date) },
    { key: 'item_name', header: 'Item', render: (r) => `${r.item_code} - ${r.item_name}` },
    { key: 'reference', header: 'Reference' },
    { key: 'movement_type', header: 'Movement', render: (r) => <Badge>{r.movement_type}</Badge> },
    {
      key: 'qty_in',
      header: 'Qty In',
      className: 'text-right',
      render: (r) => (r.qty_in > 0 ? <span className="text-emerald-800 font-semibold">+{r.qty_in} {r.unit}</span> : '-'),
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
      render: (r) => <Badge variant={r.status === 'OK' ? 'success' : 'danger'}>{r.status}</Badge>,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-300/80">
        <h1 className="text-xl font-bold text-slate-900">Inventory and Stock Ledger</h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Unified movement ledger across Raw Materials, Packaging Materials, and Finished Goods
        </p>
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
            className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-wide ${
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
        <div className="flex flex-wrap gap-3">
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
        </div>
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
