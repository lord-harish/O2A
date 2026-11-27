import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerService } from '@/services/customer.service';
import { paymentService, receivableService } from '@/services/finance.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { SummaryPanel } from '@/components/ui/SummaryPanel';

export default function PaymentForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [customerId, setCustomerId] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [notes, setNotes] = useState('');
  const [allocMap, setAllocMap] = useState<Record<string, string>>({});

  const { data: customersData } = useQuery({
    queryKey: ['customers-active'],
    queryFn: () => customerService.getAll({ is_active: true, page_size: 100 }),
  });

  const { data: receivablesData } = useQuery({
    queryKey: ['customer-open-invoices', customerId],
    queryFn: () => receivableService.getSummary({ customer_id: customerId }),
    enabled: Boolean(customerId),
  });

  const openInvoices = useMemo(
    () => (receivablesData?.invoices ?? []).filter((inv) => inv.outstanding_amount > 0),
    [receivablesData]
  );

  const numericAmount = Number(amount) || 0;
  const totalAllocated = useMemo(
    () =>
      Object.values(allocMap).reduce((sum, val) => {
        const n = Number(val);
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0),
    [allocMap]
  );
  const unallocated = Math.max(0, numericAmount - totalAllocated);

  const handleAutoAllocate = () => {
    let remaining = numericAmount;
    const next: Record<string, string> = {};
    for (const inv of openInvoices) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, inv.outstanding_amount);
      if (take > 0) {
        next[inv.invoice_id] = take.toFixed(2);
        remaining = Number((remaining - take).toFixed(2));
      }
    }
    setAllocMap(next);
  };

  const mutation = useMutation({
    mutationFn: (postImmediately: boolean) => {
      const allocations = Object.entries(allocMap)
        .map(([invoice_id, v]) => ({ invoice_id, allocated_amount: Number(v) }))
        .filter((a) => a.allocated_amount > 0);
      return paymentService.create({
        customer_id: customerId,
        payment_date: paymentDate,
        amount: numericAmount,
        payment_method: paymentMethod,
        reference_number: referenceNumber || undefined,
        bank_cash_account: bankAccount || undefined,
        notes: notes || undefined,
        post_immediately: postImmediately,
        allocations,
      });
    },
    onSuccess: (p) => {
      toast.success(`Payment ${p.payment_number} ${p.status === 'POSTED' ? 'posted' : 'saved as draft'}`);
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['owner-dashboard'] });
      navigate(`/payments/${p.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save payment')),
  });

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="Record Customer Payment"
        subtitle="Capture incoming customer receipt and allocate partially or fully across open GST invoices"
        breadcrumbs={[
          { label: 'Sales', to: '/payments' },
          { label: 'Payments', to: '/payments' },
          { label: 'Record Payment' },
        ]}
        backTo="/payments"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          <FormSection
            step={1}
            title="Receipt Details"
            description="Customer identity, settlement instrument, and receipt reference"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Select
                  label="Customer *"
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setAllocMap({});
                  }}
                  placeholder="Select customer"
                  options={(customersData?.items ?? []).map((c) => ({
                    value: c.id,
                    label: `${c.customer_code} - ${c.name}`,
                  }))}
                />
              </div>
              <Input
                label="Payment Date *"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
              <Input
                label="Amount Received (Rs.) *"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="4000.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Select
                label="Payment Method *"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                options={[
                  { value: 'BANK_TRANSFER', label: 'Bank Transfer (NEFT/RTGS/IMPS)' },
                  { value: 'UPI', label: 'UPI' },
                  { value: 'CASH', label: 'Cash' },
                  { value: 'CHEQUE', label: 'Cheque' },
                  { value: 'CARD', label: 'Card' },
                  { value: 'OTHER', label: 'Other' },
                ]}
              />
              <Input
                label="Reference / UTR Number"
                placeholder="UTR12345678"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
              />
              <Input
                label="Bank / Cash Account"
                placeholder="HDFC Current Account"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
              />
              <Input
                label="Notes"
                placeholder="Optional receipt notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </FormSection>

          {customerId && (
            <FormSection
              step={2}
              title="Invoices with Outstanding Balance"
              description="Leave allocation blank to retain as unallocated customer credit"
              actions={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={numericAmount <= 0 || openInvoices.length === 0}
                  onClick={handleAutoAllocate}
                >
                  Auto-Allocate FIFO
                </Button>
              }
            >
              {openInvoices.length === 0 ? (
                <div className="text-sm text-slate-600 py-2">
                  No open outstanding invoices for this customer. You can still record an unallocated advance receipt.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left tabular-nums">
                    <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">Invoice #</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Due Date</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2 text-right">Outstanding</th>
                        <th className="px-3 py-2 w-36">Allocate (Rs.)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {openInvoices.map((inv) => (
                        <tr key={inv.invoice_id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono font-medium text-brand-600">{inv.invoice_number}</td>
                          <td className="px-3 py-2">{formatDate(inv.invoice_date)}</td>
                          <td className="px-3 py-2">{formatDate(inv.due_date)}</td>
                          <td className="px-3 py-2 text-right">{formatCurrency(inv.grand_total)}</td>
                          <td className="px-3 py-2 text-right font-semibold text-red-700">
                            {formatCurrency(inv.outstanding_amount)}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              max={inv.outstanding_amount}
                              step="0.01"
                              value={allocMap[inv.invoice_id] ?? ''}
                              onChange={(e) =>
                                setAllocMap((prev) => ({ ...prev, [inv.invoice_id]: e.target.value }))
                              }
                              placeholder="0.00"
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-right text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </FormSection>
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          <SummaryPanel
            title="Receipt Summary"
            subtitle="Live allocation validation"
            lines={[
              { label: 'Receipt Amount', value: formatCurrency(numericAmount), emphasize: true, tone: 'brand' },
              { label: 'Total Allocated', value: formatCurrency(totalAllocated), tone: 'success' },
              { label: 'Unallocated Credit', value: formatCurrency(unallocated), tone: unallocated > 0 ? 'default' : 'success' },
            ]}
            footer={
              <div className="flex flex-col gap-2">
                <Button
                  disabled={!customerId || numericAmount <= 0 || totalAllocated > numericAmount}
                  loading={mutation.isPending}
                  onClick={() => mutation.mutate(true)}
                  className="w-full"
                >
                  Record and Post Payment
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    disabled={!customerId || numericAmount <= 0}
                    loading={mutation.isPending}
                    onClick={() => mutation.mutate(false)}
                  >
                    Save Draft
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/payments')}>
                    Cancel
                  </Button>
                </div>
              </div>
            }
          />
        </div>
      </div>
    </div>
  );
}
