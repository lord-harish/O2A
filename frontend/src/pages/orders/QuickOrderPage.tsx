import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { customerService } from '@/services/customer.service';
import { productService } from '@/services/product.service';
import { orderService } from '@/services/sales.service';
import { useToast } from '@/contexts/ToastContext';
import type { Customer, Product, SalesOrder } from '@/types';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { SearchInput } from '@/components/ui/SearchInput';

export default function QuickOrderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [customerSearch, setCustomerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [draftOrder, setDraftOrder] = useState<SalesOrder | null>(null);
  const [showTaxDetails, setShowTaxDetails] = useState(false);

  const { data: customersData, isLoading: loadingCustomers } = useQuery({
    queryKey: ['active-customers', customerSearch],
    queryFn: () =>
      customerService.getAll({
        search: customerSearch || undefined,
        is_active: true,
        page: 1,
        page_size: 50,
      }),
  });

  const { data: productsData, isLoading: loadingProducts } = useQuery({
    queryKey: ['active-products', productSearch],
    queryFn: () =>
      productService.getAll({
        search: productSearch || undefined,
        is_active: true,
        page: 1,
        page_size: 100,
      }),
  });

  const customers = customersData?.items ?? [];
  const products = productsData?.items ?? [];

  const selectedItems = useMemo(
    () =>
      Object.entries(quantities)
        .filter(([, qty]) => qty > 0)
        .map(([product_id, quantity]) => ({ product_id, quantity })),
    [quantities]
  );

  const totalUnits = useMemo(
    () => selectedItems.reduce((acc, i) => acc + i.quantity, 0),
    [selectedItems]
  );

  const setQty = (productId: string, nextQty: number) => {
    setQuantities((prev) => {
      const clamped = Math.max(0, Math.round(nextQty));
      if (clamped === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: clamped };
    });
  };

  // Creates or updates DRAFT order on server so backend TaxService computes exact GST & totals
  const prepareReviewMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCustomer) throw new Error('Select a customer first');
      if (selectedItems.length === 0) throw new Error('Add at least one product');
      if (draftOrder) {
        return orderService.update(draftOrder.id, {
          notes: notes || undefined,
          items: selectedItems,
        });
      }
      return orderService.create({
        customer_id: selectedCustomer.id,
        notes: notes || undefined,
        submit: false,
        items: selectedItems,
      });
    },
    onSuccess: (order) => {
      setDraftOrder(order);
      setStep(3);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to prepare order review')),
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!draftOrder) throw new Error('Order draft missing');
      return orderService.submit(draftOrder.id);
    },
    onSuccess: (submitted) => {
      toast.success(`Order ${submitted.order_number} submitted for verification`);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate(`/orders/${submitted.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to submit order')),
  });

  return (
    <div className="space-y-4 max-w-3xl mx-auto pb-24">
      {/* Header & Stepper */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">New Sales Order</h1>
            <p className="text-xs text-slate-500">
              {step === 1 && 'Step 1 of 3 · Select Customer'}
              {step === 2 && `Step 2 of 3 · Add Products (${selectedCustomer?.name})`}
              {step === 3 && 'Step 3 of 3 · Review & Submit'}
            </p>
          </div>
        </div>
      </div>

      {/* Step Progress Bar */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: 'Customer' },
          { num: 2, label: 'Products' },
          { num: 3, label: 'Review' },
        ].map((s) => (
          <div
            key={s.num}
            className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border ${
              step === s.num
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : step > s.num
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-slate-200 text-slate-400'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white/80 flex items-center justify-center text-[11px] border border-current">
              {step > s.num ? <Check className="w-3 h-3" /> : s.num}
            </span>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      {/* STEP 1: CUSTOMER SELECTION */}
      {step === 1 && (
        <div className="space-y-3">
          <SearchInput
            value={customerSearch}
            onChange={setCustomerSearch}
            placeholder="Search customers by name, code, city..."
            className="sm:max-w-full"
          />

          {loadingCustomers ? (
            <LoadingSpinner message="Loading active customers..." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {customers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(c);
                      setDraftOrder(null);
                      setStep(2);
                    }}
                    className={`text-left p-4 rounded-xl border transition-all min-h-[88px] flex flex-col justify-between ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                        : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div>
                        <div className="text-base font-semibold text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {[c.city, c.state].filter(Boolean).join(', ') || 'No location'}
                        </div>
                      </div>
                      <Badge variant={c.type === 'DISTRIBUTOR' ? 'info' : 'default'}>
                        {c.type}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500 w-full">
                      <span className="font-mono">{c.customer_code}</span>
                      <span>{c.gstin ? `GSTIN: ${c.gstin}` : 'Unregistered'}</span>
                    </div>
                  </button>
                );
              })}
              {customers.length === 0 && (
                <div className="col-span-full p-8 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
                  <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  No active customers match your search.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: MOBILE-FIRST PRODUCT SELECTION */}
      {step === 2 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-sm">
            <div>
              <span className="text-slate-500">Customer: </span>
              <span className="font-semibold text-slate-900">{selectedCustomer?.name}</span>
              <span className="text-xs text-slate-500 ml-2">({selectedCustomer?.state || '—'})</span>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Change
            </button>
          </div>

          <SearchInput
            value={productSearch}
            onChange={setProductSearch}
            placeholder="Search products..."
            className="sm:max-w-full"
          />

          {loadingProducts ? (
            <LoadingSpinner message="Loading products..." />
          ) : (
            <div className="space-y-3">
              {products.map((p: Product) => {
                const qty = quantities[p.id] || 0;
                return (
                  <div
                    key={p.id}
                    className={`bg-white rounded-xl border p-4 transition-all ${
                      qty > 0 ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-base font-semibold text-slate-900">
                          {p.name} {p.pack_size ? `(${p.pack_size})` : ''}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{p.product_code}</span>
                          {' · '}
                          <span className="font-semibold text-slate-800">
                            {formatCurrency(p.selling_price)}
                          </span>{' '}
                          / {p.pack_size_unit === 'g' || p.pack_size_unit === 'kg' ? 'packet' : p.pack_size_unit || 'unit'}
                        </div>
                      </div>

                      {/* Large touch-friendly stepper */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQty(p.id, qty - 1)}
                          className="w-11 h-11 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 flex items-center justify-center text-slate-700"
                          aria-label={`Decrease ${p.name}`}
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={qty === 0 ? '' : qty}
                          placeholder="0"
                          onChange={(e) => setQty(p.id, Number(e.target.value) || 0)}
                          className="w-16 h-11 text-center font-semibold text-base rounded-xl border border-slate-300 focus:border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setQty(p.id, qty + 1)}
                          className="w-11 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white flex items-center justify-center"
                          aria-label={`Increase ${p.name}`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Fast preset chips for under-1-minute order entry */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {[10, 25, 50, 100, 150].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setQty(p.id, qty + preset)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700"
                        >
                          +{preset}
                        </button>
                      ))}
                      {qty > 0 && (
                        <button
                          type="button"
                          onClick={() => setQty(p.id, 0)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 ml-auto"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {products.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
                  <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  No active products found.
                </div>
              )}
            </div>
          )}

          {/* Sticky Mobile Action Bar */}
          <div className="fixed bottom-16 lg:bottom-4 inset-x-4 max-w-3xl mx-auto z-20">
            <div className="bg-slate-900 text-white rounded-2xl shadow-xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5 text-indigo-300" />
                <div>
                  <div className="text-xs text-slate-300">{selectedItems.length} product(s)</div>
                  <div className="text-sm font-semibold">{totalUnits} total units</div>
                </div>
              </div>
              <Button
                disabled={selectedItems.length === 0}
                loading={prepareReviewMutation.isPending}
                onClick={() => prepareReviewMutation.mutate()}
              >
                Review Order
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: SERVER-VALIDATED ORDER REVIEW */}
      {step === 3 && draftOrder && (
        <div className="space-y-4">
          <Card title="Order Review">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Customer</div>
                  <div className="font-semibold text-slate-900">{draftOrder.customer_name}</div>
                  <div className="text-xs text-slate-500">
                    Place of supply: {draftOrder.customer_state || 'Default'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Draft Ref</div>
                  <div className="font-mono text-xs font-semibold text-slate-800">
                    {draftOrder.order_number}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {draftOrder.items.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-medium text-slate-900">
                        {item.product_name} {item.pack_size ? `(${item.pack_size})` : ''}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.quantity} × {formatCurrency(item.unit_price)}
                      </div>
                    </div>
                    <div className="font-semibold text-slate-900">
                      {formatCurrency(item.taxable_value)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowTaxDetails((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <span>GST Tax Breakdown (Server Calculated)</span>
                  {showTaxDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                {showTaxDetails && (
                  <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Taxable Value</span>
                      <span>{formatCurrency(draftOrder.taxable_value)}</span>
                    </div>
                    {draftOrder.cgst_amount > 0 && (
                      <div className="flex justify-between">
                        <span>CGST</span>
                        <span>{formatCurrency(draftOrder.cgst_amount)}</span>
                      </div>
                    )}
                    {draftOrder.sgst_amount > 0 && (
                      <div className="flex justify-between">
                        <span>SGST</span>
                        <span>{formatCurrency(draftOrder.sgst_amount)}</span>
                      </div>
                    )}
                    {draftOrder.igst_amount > 0 && (
                      <div className="flex justify-between">
                        <span>IGST</span>
                        <span>{formatCurrency(draftOrder.igst_amount)}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <span className="text-base font-bold text-slate-900">Grand Total</span>
                  <span className="text-2xl font-bold text-indigo-600">
                    {formatCurrency(draftOrder.grand_total)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Order Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery instructions or notes..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button variant="secondary" onClick={() => setStep(2)} className="sm:flex-1">
                  <ArrowLeft className="w-4 h-4" />
                  Edit Products
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => navigate(`/orders/${draftOrder.id}`)}
                  className="sm:flex-1"
                >
                  Save as Draft
                </Button>
                <Button
                  loading={submitMutation.isPending}
                  onClick={() => submitMutation.mutate()}
                  className="sm:flex-[2] py-3 text-base"
                >
                  Submit Order
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
