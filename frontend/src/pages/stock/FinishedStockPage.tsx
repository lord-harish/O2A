import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productService } from '@/services/product.service';
import { stockService } from '@/services/sales.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import type { FinishedGoodStockSummary, StockMovement } from '@/types';
import { formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PlusIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Select } from '@/components/ui/Select';
import { Table, type TableColumn } from '@/components/ui/Table';

export default function FinishedStockPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState('');
  const [movementType, setMovementType] = useState('OPENING_STOCK');
  const [quantity, setQuantity] = useState('0');
  const [notes, setNotes] = useState('');

  const { data: stockList, isLoading: loadingStock } = useQuery({
    queryKey: ['finished-stock'],
    queryFn: stockService.getFinishedGoods,
  });

  const { data: movementsData, isLoading: loadingMovements } = useQuery({
    queryKey: ['stock-movements'],
    queryFn: () => stockService.getMovements({ item_type: 'FINISHED_GOOD', page: 1, page_size: 50 }),
  });

  const { data: productsData } = useQuery({
    queryKey: ['products-all-stock'],
    queryFn: () => productService.getAll({ is_active: true, page: 1, page_size: 100 }),
    enabled: isAdmin,
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      stockService.createMovement({
        item_type: 'FINISHED_GOOD',
        item_id: productId,
        movement_type: movementType,
        quantity: Number(quantity),
        unit: 'packet',
        notes: notes || undefined,
      }),
    onSuccess: () => {
      toast.success('Stock movement recorded in ledger');
      setModalOpen(false);
      setQuantity('0');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['finished-stock'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to record movement')),
  });

  const summaryCols: TableColumn<FinishedGoodStockSummary>[] = [
    { key: 'product_code', header: 'Code', render: (s) => <span className="font-mono font-medium">{s.product_code}</span> },
    { key: 'product_name', header: 'Product', render: (s) => <span className="font-medium text-slate-900">{s.product_name}</span> },
    { key: 'pack_size', header: 'Pack Size', render: (s) => s.pack_size || '-' },
    { key: 'on_hand', header: 'On Hand', className: 'text-right', render: (s) => <span className="font-semibold">{s.on_hand}</span> },
    { key: 'reserved', header: 'Reserved (Orders)', className: 'text-right', render: (s) => s.reserved },
    {
      key: 'available',
      header: 'Available',
      className: 'text-right',
      render: (s) => <Badge dot variant={s.available > 0 ? 'success' : 'danger'}>{s.available}</Badge>,
    },
  ];

  const movementCols: TableColumn<StockMovement>[] = [
    { key: 'created_at', header: 'Timestamp', render: (m) => <span className="font-mono text-xs">{formatDateTime(m.created_at)}</span> },
    {
      key: 'movement_type',
      header: 'Type',
      render: (m) => <Badge dot variant={m.quantity < 0 ? 'warning' : 'success'}>{m.movement_type}</Badge>,
    },
    {
      key: 'quantity',
      header: 'Quantity',
      className: 'text-right',
      render: (m) => (
        <span className={`font-mono font-semibold ${m.quantity < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
          {m.quantity > 0 ? `+${m.quantity}` : m.quantity} {m.unit}
        </span>
      ),
    },
    { key: 'source_type', header: 'Source', render: (m) => m.source_type || '-' },
    { key: 'notes', header: 'Notes', render: (m) => m.notes || '-' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finished Goods Stock Ledger"
        subtitle="Balances are computed exclusively from traceable ledger movements"
        breadcrumbs={[{ label: 'Production' }, { label: 'Finished Goods' }]}
        actions={
          isAdmin && (
            <Button
              onClick={() => {
                const firstProd = productsData?.items?.[0]?.id || '';
                if (!productId && firstProd) setProductId(firstProd);
                setModalOpen(true);
              }}
            >
              <PlusIcon className="w-4 h-4" />
              Record Stock Movement
            </Button>
          )
        }
      />

      <div className="space-y-2.5">
        <SectionHeader title="Current Finished Goods Balances" />
        <Table columns={summaryCols} data={stockList ?? []} loading={loadingStock} rowKey={(r) => r.product_id} />
      </div>

      <div className="space-y-2.5">
        <SectionHeader title="Recent Stock Movements" />
        <Table
          columns={movementCols}
          data={movementsData?.items ?? []}
          loading={loadingMovements}
          emptyMessage="No stock movements recorded yet."
        />
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Finished-Goods Stock Movement"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjustMutation.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Product *"
            required
            placeholder="Select product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            options={(productsData?.items ?? []).map((p) => ({
              value: p.id,
              label: `${p.product_code} - ${p.name} (${p.pack_size || ''})`,
            }))}
          />
          <Select
            label="Movement Type *"
            value={movementType}
            onChange={(e) => setMovementType(e.target.value)}
            options={[
              { value: 'OPENING_STOCK', label: 'OPENING_STOCK' },
              { value: 'PRODUCTION_OUTPUT', label: 'PRODUCTION_OUTPUT' },
              { value: 'ADJUSTMENT', label: 'ADJUSTMENT' },
            ]}
          />
          <Input
            label="Quantity (packets) *"
            type="number"
            step="1"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <Input
            label="Notes"
            placeholder="Reason or batch reference"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={adjustMutation.isPending}>
              Record Movement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
