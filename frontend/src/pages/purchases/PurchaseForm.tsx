import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { supplierService } from '@/services/supplier.service';
import { rawMaterialService } from '@/services/rawMaterial.service';
import { packagingMaterialService } from '@/services/packagingMaterial.service';
import { purchaseService } from '@/services/production.service';
import { useToast } from '@/contexts/ToastContext';
import { VALID_UNITS } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

interface DraftLine {
  material_type: 'RAW_MATERIAL' | 'PACKAGING';
  material_id: string;
  quantity: string;
  unit: string;
  unit_price: string;
  tax_rate: string;
  batch_number: string;
}

export default function PurchaseForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [supplierId, setSupplierId] = useState('');
  const [notes, setNotes] = useState('');
  const [postNow, setPostNow] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([
    {
      material_type: 'RAW_MATERIAL',
      material_id: '',
      quantity: '60',
      unit: 'kg',
      unit_price: '45',
      tax_rate: '0',
      batch_number: '',
    },
  ]);

  const { data: suppliersData } = useQuery({
    queryKey: ['suppliers-all'],
    queryFn: () => supplierService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });
  const { data: rmData } = useQuery({
    queryKey: ['rm-all-po'],
    queryFn: () => rawMaterialService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });
  const { data: pkgData } = useQuery({
    queryKey: ['pkg-all-po'],
    queryFn: () => packagingMaterialService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });

  const mutation = useMutation({
    mutationFn: () =>
      purchaseService.create({
        supplier_id: supplierId,
        notes: notes || undefined,
        post_immediately: postNow,
        items: lines.map((l) => ({
          material_type: l.material_type,
          material_id: l.material_id,
          quantity: Number(l.quantity),
          unit: l.unit,
          unit_price: Number(l.unit_price),
          tax_rate: Number(l.tax_rate) || 0,
          batch_number: l.batch_number || undefined,
        })),
      }),
    onSuccess: (p) => {
      toast.success(
        p.status === 'POSTED'
          ? `Purchase ${p.purchase_number} posted & stock updated`
          : `Purchase ${p.purchase_number} saved as Draft`
      );
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-balances'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-ledger'] });
      navigate('/purchases');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to create purchase')),
  });

  const suppliers = suppliersData?.items ?? [];
  const rawMaterials = rmData?.items ?? [];
  const pkgMaterials = pkgData?.items ?? [];

  const updateLine = (idx: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/purchases')}>
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        <h1 className="text-2xl font-bold text-slate-900">New Material Purchase</h1>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-5"
      >
        <Card title="Supplier & Receipt Details">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Supplier *"
              required
              placeholder="Select supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={suppliers.map((s) => ({
                value: s.id,
                label: `${s.supplier_code} — ${s.name}`,
              }))}
            />
            <Input
              label="Notes"
              placeholder="Invoice / Bill reference"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <label className="mt-4 inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={postNow}
              onChange={(e) => setPostNow(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Post receipt immediately (adds stock & updates Weighted Average Cost)
          </label>
        </Card>

        <Card
          title="Purchase Items"
          actions={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  {
                    material_type: 'RAW_MATERIAL',
                    material_id: '',
                    quantity: '1',
                    unit: 'kg',
                    unit_price: '1',
                    tax_rate: '0',
                    batch_number: '',
                  },
                ])
              }
            >
              <Plus className="w-4 h-4" />
              Add Item
            </Button>
          }
        >
          <div className="space-y-3">
            {lines.map((line, idx) => {
              const opts =
                line.material_type === 'RAW_MATERIAL'
                  ? rawMaterials.map((m) => ({ value: m.id, label: `${m.material_code} — ${m.name}` }))
                  : pkgMaterials.map((m) => ({ value: m.id, label: `${m.material_code} — ${m.name}` }));

              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div className="sm:col-span-2">
                    <Select
                      label="Type"
                      value={line.material_type}
                      onChange={(e) => {
                        const mt = e.target.value as 'RAW_MATERIAL' | 'PACKAGING';
                        updateLine(idx, {
                          material_type: mt,
                          material_id: '',
                          unit: mt === 'PACKAGING' ? 'piece' : 'kg',
                        });
                      }}
                      options={[
                        { value: 'RAW_MATERIAL', label: 'Raw Mat' },
                        { value: 'PACKAGING', label: 'Packaging' },
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Select
                      label="Material *"
                      required
                      placeholder="Select"
                      value={line.material_id}
                      onChange={(e) => updateLine(idx, { material_id: e.target.value })}
                      options={opts}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Qty *"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={line.quantity}
                      onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      label="Unit *"
                      value={line.unit}
                      onChange={(e) => updateLine(idx, { unit: e.target.value })}
                      options={VALID_UNITS.map((u) => ({ value: u, label: u }))}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Rate (₹) *"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={line.unit_price}
                      onChange={(e) => updateLine(idx, { unit_price: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={lines.length <= 1}
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate('/purchases')}>Cancel</Button>
          <Button type="submit" loading={mutation.isPending}>
            {postNow ? 'Create & Post Purchase' : 'Save Draft Purchase'}
          </Button>
        </div>
      </form>
    </div>
  );
}
