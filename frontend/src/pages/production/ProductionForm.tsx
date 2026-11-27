import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bomService } from '@/services/bom.service';
import { productService } from '@/services/product.service';
import { productionService } from '@/services/production.service';
import { settingsService } from '@/services/sales.service';
import { useToast } from '@/contexts/ToastContext';
import type { BOM, ProductionRun } from '@/types';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { SummaryPanel } from '@/components/ui/SummaryPanel';

interface ConsumptionLine {
  material_type: 'RAW_MATERIAL' | 'PACKAGING';
  material_id: string;
  material_name: string;
  planned_per_batch: number;
  actual_quantity: string;
  damaged_quantity: string;
  unit: string;
  wastage_reason: string;
}

export default function ProductionForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [productId, setProductId] = useState('');
  const [bomId, setBomId] = useState('');
  const [batchCount, setBatchCount] = useState('1');
  const [actualGoodOutput, setActualGoodOutput] = useState('188');
  const [wastageOutput, setWastageOutput] = useState('12');
  const [labourCost, setLabourCost] = useState('1200');
  const [gasPowerCost, setGasPowerCost] = useState('600');
  const [otherOverhead, setOtherOverhead] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<ConsumptionLine[]>([]);
  const [confirmRun, setConfirmRun] = useState<ProductionRun | null>(null);

  const { data: productsData } = useQuery({
    queryKey: ['prod-products'],
    queryFn: () => productService.getAll({ is_active: true, page: 1, page_size: 100 }),
  });

  const { data: bomsData } = useQuery({
    queryKey: ['prod-boms', productId],
    queryFn: () => bomService.getAll({ product_id: productId || undefined, is_active: true, page: 1, page_size: 50 }),
    enabled: Boolean(productId),
  });

  const { data: companySettings } = useQuery({
    queryKey: ['company-settings'],
    queryFn: settingsService.getCompany,
  });

  const activeBoms = bomsData?.items ?? [];
  const selectedBom: BOM | undefined = activeBoms.find((b) => b.id === bomId);
  const tolerance = companySettings?.production_variance_tolerance ?? 3;

  useEffect(() => {
    if (activeBoms.length > 0 && !activeBoms.some((b) => b.id === bomId)) {
      setBomId(activeBoms[0].id);
    }
  }, [activeBoms, bomId]);

  useEffect(() => {
    if (!selectedBom) {
      setLines([]);
      return;
    }
    const batches = Math.max(0.01, Number(batchCount) || 1);
    setLines(
      selectedBom.items.map((item) => ({
        material_type: item.material_type,
        material_id: item.material_id,
        material_name: item.material_name || item.material_id,
        planned_per_batch: item.quantity,
        actual_quantity: String(Number((item.quantity * batches).toFixed(4))),
        damaged_quantity: '0',
        unit: item.unit,
        wastage_reason: '',
      }))
    );
  }, [selectedBom]);

  const buildPayload = () => ({
    product_id: productId,
    bom_id: bomId,
    batch_count: Number(batchCount) || 1,
    actual_good_output: Number(actualGoodOutput) || 0,
    wastage_output: Number(wastageOutput) || 0,
    notes: notes || undefined,
    labour_cost: Number(labourCost) || 0,
    gas_cost: Number(gasPowerCost) || 0,
    power_cost: 0,
    other_overhead: Number(otherOverhead) || 0,
    consumptions: lines.map((l) => ({
      material_type: l.material_type,
      material_id: l.material_id,
      actual_quantity: Number(l.actual_quantity) || 0,
      damaged_quantity: Number(l.damaged_quantity) || 0,
      unit: l.unit,
      wastage_reason: l.wastage_reason || undefined,
    })),
  });

  const prepareMutation = useMutation({
    mutationFn: async () => {
      if (confirmRun) {
        return productionService.update(confirmRun.id, buildPayload());
      }
      return productionService.create(buildPayload());
    },
    onSuccess: (run) => {
      setConfirmRun(run);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to prepare production run')),
  });

  const postMutation = useMutation({
    mutationFn: () => productionService.post(confirmRun!.id),
    onSuccess: (posted) => {
      toast.success(`Production ${posted.production_number} posted! Stock & costing updated.`);
      queryClient.invalidateQueries({ queryKey: ['production-runs'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-balances'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-ledger'] });
      queryClient.invalidateQueries({ queryKey: ['finished-stock'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate(`/production/${posted.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to post production run')),
  });

  const batchesNum = Number(batchCount) || 1;
  const expectedOutput = selectedBom ? selectedBom.expected_output * batchesNum : 0;
  const totalDirectOverheads = (Number(labourCost) || 0) + (Number(gasPowerCost) || 0) + (Number(otherOverhead) || 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="New Production Run"
        subtitle="Select finished product & active BOM, record actual consumption, output yield, and direct overheads"
        breadcrumbs={[
          { label: 'Production', to: '/production' },
          { label: 'Runs', to: '/production' },
          { label: 'New Run' },
        ]}
        backTo="/production"
      />

      <FormSection
        step={1}
        title="Product, BOM & Batch Count"
        description="Expected output scales proportionally from BOM recipe"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Finished Product *"
            placeholder="Select product"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setBomId('');
              setConfirmRun(null);
            }}
            options={(productsData?.items ?? []).map((p) => ({
              value: p.id,
              label: `${p.product_code} - ${p.name} (${p.pack_size || ''})`,
            }))}
          />
          <Select
            label="Active BOM *"
            placeholder={productId ? 'Select BOM' : 'Select product first'}
            value={bomId}
            onChange={(e) => setBomId(e.target.value)}
            options={activeBoms.map((b) => ({
              value: b.id,
              label: `${b.bom_code} (v${b.version}) - ${b.expected_output} ${b.output_unit}/batch`,
            }))}
          />
          <Input
            label="Batch Count *"
            type="number"
            min="0.1"
            step="0.5"
            value={batchCount}
            onChange={(e) => setBatchCount(e.target.value)}
          />
        </div>
        {selectedBom && (
          <div className="mt-3 p-3 rounded-md bg-brand-50 border border-brand-200 text-xs text-brand-700 flex flex-wrap gap-4 tabular-nums">
            <span>Expected Output: <strong>{expectedOutput} {selectedBom.output_unit}</strong></span>
            <span>Tolerance Threshold: <strong>±{tolerance}%</strong></span>
            <span>Valuation Method: <strong>Weighted Average Cost</strong></span>
          </div>
        )}
      </FormSection>

      {lines.length > 0 && (
        <FormSection
          step={2}
          title="Planned vs Actual Material Consumption"
          description="Variances outside tolerance threshold are flagged automatically"
        >
          <div className="space-y-3">
            {lines.map((line, idx) => {
              const planned = line.planned_per_batch * batchesNum;
              const actualTotal = (Number(line.actual_quantity) || 0) + (Number(line.damaged_quantity) || 0);
              const varPct = planned > 0 ? ((actualTotal - planned) / planned) * 100 : 0;
              const flagged = Math.abs(varPct) > tolerance;

              return (
                <div
                  key={`${line.material_type}-${line.material_id}`}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-3 rounded-md bg-slate-50 border border-slate-200"
                >
                  <div className="sm:col-span-3">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={line.material_type === 'RAW_MATERIAL' ? 'warning' : 'info'}>
                        {line.material_type === 'RAW_MATERIAL' ? 'Raw' : 'Pkg'}
                      </Badge>
                      <span className="font-semibold text-sm text-slate-900">{line.material_name}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 tabular-nums">
                      Planned: <strong>{planned} {line.unit}</strong>
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label={`Actual Used (${line.unit})`}
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.actual_quantity}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], actual_quantity: e.target.value };
                        setLines(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label={`Damaged / Waste (${line.unit})`}
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.damaged_quantity}
                      onChange={(e) => {
                        const next = [...lines];
                        next[idx] = { ...next[idx], damaged_quantity: e.target.value };
                        setLines(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-3 pb-2 text-right tabular-nums">
                    <div className="text-xs text-slate-500">Total: {actualTotal} {line.unit}</div>
                    <div className="mt-1">
                      <Badge variant={flagged ? 'warning' : 'success'} dot>
                        {varPct > 0 ? `+${varPct.toFixed(2)}%` : `${varPct.toFixed(2)}%`} {flagged ? 'Flagged' : 'Normal'}
                      </Badge>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>
      )}

      {selectedBom && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormSection step={3} title="Good Output & Wastage">
              <div className="space-y-3">
                <Input
                  label={`Actual Good Output (${selectedBom.output_unit}) *`}
                  type="number"
                  min="1"
                  step="1"
                  value={actualGoodOutput}
                  onChange={(e) => setActualGoodOutput(e.target.value)}
                />
                <Input
                  label={`Wastage / Shortfall (${selectedBom.output_unit})`}
                  type="number"
                  min="0"
                  step="1"
                  value={wastageOutput}
                  onChange={(e) => setWastageOutput(e.target.value)}
                />
                <Input
                  label="Supervisor Notes"
                  placeholder="Shift or batch notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </FormSection>

            <FormSection step={4} title="Direct Overhead Costs">
              <div className="space-y-3">
                <Input
                  label="Labour Cost (₹)"
                  type="number"
                  min="0"
                  step="1"
                  value={labourCost}
                  onChange={(e) => setLabourCost(e.target.value)}
                />
                <Input
                  label="Gas / Power Cost (₹)"
                  type="number"
                  min="0"
                  step="1"
                  value={gasPowerCost}
                  onChange={(e) => setGasPowerCost(e.target.value)}
                />
                <Input
                  label="Other Overhead (₹)"
                  type="number"
                  min="0"
                  step="1"
                  value={otherOverhead}
                  onChange={(e) => setOtherOverhead(e.target.value)}
                />
              </div>
            </FormSection>
          </div>

          <div className="lg:col-span-4">
            <SummaryPanel
              title="Run Preview"
              subtitle="Server calculates exact WAC material costs before posting"
              lines={[
                { label: 'Expected Output', value: `${expectedOutput} ${selectedBom.output_unit}` },
                { label: 'Actual Good Output', value: `${actualGoodOutput} ${selectedBom.output_unit}`, tone: 'success' },
                { label: 'Direct Overheads', value: formatCurrency(totalDirectOverheads), emphasize: true, tone: 'brand' },
              ]}
              footer={
                <div className="flex flex-col gap-2">
                  <Button loading={prepareMutation.isPending} onClick={() => prepareMutation.mutate()} className="w-full">
                    Review Variance & Costing
                  </Button>
                  <Button variant="secondary" onClick={() => navigate('/production')} className="w-full">
                    Cancel
                  </Button>
                </div>
              }
            />
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(confirmRun)}
        onClose={() => setConfirmRun(null)}
        title={`Confirm Production Run - ${confirmRun?.production_number}`}
        size="lg"
      >
        {confirmRun && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-md border border-slate-200 tabular-nums">
              <div>
                <div className="text-xs text-slate-500">Expected</div>
                <div className="font-semibold">{confirmRun.planned_output} {confirmRun.output_unit}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Actual Good</div>
                <div className="font-semibold text-emerald-700">{confirmRun.actual_good_output} {confirmRun.output_unit}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Yield Variance</div>
                <div className="font-semibold flex items-center gap-1.5">
                  <span className={confirmRun.yield_flagged ? 'text-amber-700' : 'text-slate-900'}>
                    {confirmRun.yield_variance_pct}%
                  </span>
                  {confirmRun.yield_flagged && <Badge variant="warning" dot>Flagged</Badge>}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Cost / Packet</div>
                <div className="font-semibold text-brand-600">{formatCurrency(confirmRun.cost_per_packet)}</div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase text-slate-500">Stock Impact & Variance</div>
              {confirmRun.consumptions.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 tabular-nums">
                  <span>{c.material_name}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-red-600">-{c.total_consumed} {c.unit}</span>
                    <Badge variant={c.is_flagged ? 'warning' : 'default'}>
                      {c.variance_percentage > 0 ? `+${c.variance_percentage}%` : `${c.variance_percentage}%`}
                    </Badge>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between py-1.5 font-semibold text-emerald-700 tabular-nums">
                <span>Finished Goods ({confirmRun.product_name})</span>
                <span>+{confirmRun.actual_good_output} {confirmRun.output_unit}</span>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-semibold tabular-nums">
              <span>Total Production Cost ({confirmRun.valuation_method})</span>
              <span className="text-lg text-brand-600">{formatCurrency(confirmRun.total_production_cost)}</span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => navigate(`/production/${confirmRun.id}`)}>
                Save as Draft
              </Button>
              <Button loading={postMutation.isPending} onClick={() => postMutation.mutate()}>
                Post Production Run
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
