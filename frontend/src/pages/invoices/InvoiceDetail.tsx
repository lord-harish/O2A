import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dispatchService, invoiceService } from '@/services/sales.service';
import { creditNoteService } from '@/services/finance.service';
import { auditLogService } from '@/services/dashboard.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DetailSection } from '@/components/ui/DetailSection';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  CheckCircleIcon,
  ClockIcon,
  CreditCardIcon,
  DownloadIcon,
  FileTextIcon,
  TruckIcon,
} from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { SummaryPanel } from '@/components/ui/SummaryPanel';
import { Timeline } from '@/components/ui/Timeline';

export default function InvoiceDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [cnModalOpen, setCnModalOpen] = useState(false);
  const [cnType, setCnType] = useState<'FINANCIAL' | 'SALES_RETURN'>('FINANCIAL');
  const [cnReason, setCnReason] = useState('');
  const [cnTaxable, setCnTaxable] = useState('');
  const [cnRestock, setCnRestock] = useState(false);

  const { data: invoice, isLoading, error, refetch } = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => invoiceService.getById(id!),
    enabled: Boolean(id),
  });

  const { data: creditNotes } = useQuery({
    queryKey: ['invoice-credit-notes', id],
    queryFn: () => creditNoteService.getAll({ invoice_id: id! }),
    enabled: Boolean(id),
  });

  const { data: trace } = useQuery({
    queryKey: ['trace', 'INVOICE', id],
    queryFn: () => auditLogService.getTrace('INVOICE', id!),
    enabled: Boolean(id),
  });

  const cnMutation = useMutation({
    mutationFn: () =>
      creditNoteService.create({
        invoice_id: id!,
        credit_type: cnType,
        reason: cnReason,
        taxable_amount: cnTaxable ? Number(cnTaxable) : undefined,
        restock_items: cnType === 'SALES_RETURN' && cnRestock,
        post_immediately: true,
      }),
    onSuccess: (cn) => {
      toast.success(`Credit Note ${cn.credit_note_number} posted`);
      setCnModalOpen(false);
      setCnReason('');
      setCnTaxable('');
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['invoice-credit-notes', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['receivables'] });
      queryClient.invalidateQueries({ queryKey: ['finished-stock'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to issue credit note')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => invoiceService.cancel(id!, cancelReason),
    onSuccess: () => {
      toast.success('Invoice cancelled');
      setCancelModalOpen(false);
      setCancelReason('');
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to cancel invoice')),
  });

  const dispatchMutation = useMutation({
    mutationFn: () =>
      dispatchService.create({
        invoice_id: id!,
        notes: dispatchNotes || undefined,
        post_immediately: true,
      }),
    onSuccess: (dsp) => {
      toast.success(`Dispatch ${dsp.dispatch_number} posted & stock reduced`);
      setDispatchModalOpen(false);
      setDispatchNotes('');
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      queryClient.invalidateQueries({ queryKey: ['dispatches'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['finished-stock'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Dispatch failed')),
  });

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    try {
      const blob = await invoiceService.downloadPdf(invoice.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.invoice_number.replace(/\//g, '-')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to download PDF'));
    }
  };

  if (isLoading) return <DetailSkeleton />;

  if (error || !invoice) {
    return (
      <ErrorAlert
        title="Invoice not found"
        message={getApiErrorMessage(error, 'Failed to load GST invoice details')}
        onRetry={() => void refetch()}
      />
    );
  }

  const shareUrl = invoiceService.getSharePdfUrl(invoice.share_token);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `GST Invoice ${invoice.invoice_number} (${formatCurrency(invoice.grand_total)}) from O2A: ${shareUrl}`
  )}`;
  const hasRemainingToDispatch = invoice.items.some((i) => i.remaining_quantity > 0);
  const totalQty = invoice.items.reduce((sum, i) => sum + i.quantity, 0);
  const totalDispatched = invoice.items.reduce((sum, i) => sum + i.dispatched_quantity, 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title={invoice.invoice_number}
        subtitle={`Customer: ${invoice.customer_name} | Order: ${invoice.order_number || '-'} | Place of Supply: ${invoice.place_of_supply}`}
        breadcrumbs={[
          { label: 'Sales', to: '/invoices' },
          { label: 'Invoices', to: '/invoices' },
          { label: invoice.invoice_number },
        ]}
        backTo="/invoices"
        badge={
          <div className="flex items-center gap-1.5">
            <OrderStatusBadge status={invoice.status} />
            <OrderStatusBadge status={invoice.payment_status} />
          </div>
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => void handleDownloadPdf()}>
              <DownloadIcon className="w-4 h-4" />
              Download PDF
            </Button>
            <Button variant="secondary" onClick={() => setShareModalOpen(true)}>
              Share Link
            </Button>
            {isAdmin && invoice.status === 'POSTED' && hasRemainingToDispatch && (
              <Button onClick={() => setDispatchModalOpen(true)}>
                <TruckIcon className="w-4 h-4" />
                Create Dispatch
              </Button>
            )}
            {isAdmin && invoice.status === 'POSTED' && (
              <>
                <Button variant="secondary" onClick={() => setCnModalOpen(true)}>
                  Issue Credit Note
                </Button>
                <Button variant="danger" onClick={() => setCancelModalOpen(true)}>
                  Cancel Invoice
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Key Financial & Fulfillment Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Invoice Total"
          value={formatCurrency(invoice.grand_total)}
          context={`FY ${invoice.financial_year} · ${formatDate(invoice.invoice_date)}`}
          tone="brand"
          icon={<FileTextIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Paid & Credited"
          value={formatCurrency((invoice.paid_amount ?? 0) + (invoice.credited_amount ?? 0))}
          context={`Due: ${invoice.due_date ? formatDate(invoice.due_date) : '-'}`}
          tone="success"
          icon={<CheckCircleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Outstanding"
          value={formatCurrency(invoice.outstanding_amount ?? 0)}
          context={`Status: ${invoice.payment_status}`}
          tone={(invoice.outstanding_amount ?? 0) > 0 ? 'warning' : 'success'}
          icon={<CreditCardIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Dispatch Progress"
          value={`${totalDispatched} / ${totalQty}`}
          context={hasRemainingToDispatch ? 'Pending goods dispatch' : 'Fully dispatched'}
          tone={hasRemainingToDispatch ? 'warning' : 'success'}
          icon={<TruckIcon className="w-4 h-4" />}
        />
      </div>

      {invoice.status === 'CANCELLED' && (
        <ErrorAlert
          title="Invoice Cancelled"
          message={`Reason: ${invoice.cancellation_reason || 'Cancelled in audit trail'}`}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7">
          <DetailSection
            title="Billing Party & Statutory Details"
            fields={[
              { label: 'Customer', value: invoice.customer_name || '-' },
              { label: 'GSTIN', value: invoice.customer_gstin || 'Unregistered', mono: true },
              { label: 'State', value: invoice.customer_state || '-' },
              { label: 'Place of Supply', value: invoice.place_of_supply },
              { label: 'Sales Order Ref', value: invoice.order_number || '-', mono: true },
              { label: 'Financial Year', value: invoice.financial_year, mono: true },
            ]}
          />
        </div>

        <div className="lg:col-span-5">
          <SummaryPanel
            title="GST Tax & Settlement Summary"
            lines={[
              { label: 'Taxable Value', value: formatCurrency(invoice.taxable_value) },
              ...(invoice.cgst_amount > 0
                ? [{ label: 'CGST', value: formatCurrency(invoice.cgst_amount) }]
                : []),
              ...(invoice.sgst_amount > 0
                ? [{ label: 'SGST', value: formatCurrency(invoice.sgst_amount) }]
                : []),
              ...(invoice.igst_amount > 0
                ? [{ label: 'IGST', value: formatCurrency(invoice.igst_amount) }]
                : []),
              { label: 'Grand Total', value: formatCurrency(invoice.grand_total), emphasize: true, tone: 'brand' },
              {
                label: 'Paid / Credited',
                value: formatCurrency((invoice.paid_amount ?? 0) + (invoice.credited_amount ?? 0)),
                tone: 'success',
              },
              {
                label: 'Balance Outstanding',
                value: formatCurrency(invoice.outstanding_amount ?? 0),
                tone: (invoice.outstanding_amount ?? 0) > 0 ? 'danger' : 'success',
              },
            ]}
            footer={
              isAdmin && invoice.outstanding_amount > 0 ? (
                <Link to="/payments/new" className="text-xs font-semibold text-brand-600 hover:underline">
                  Record Payment against this invoice
                </Link>
              ) : undefined
            }
          />
        </div>
      </div>

      <Card title="Invoice Line Items" noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse tabular-nums">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-600">
                <th className="px-4 py-2.5">Item Description</th>
                <th className="px-3 py-2.5">HSN</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Dispatched</th>
                <th className="px-3 py-2.5 text-right">Rate</th>
                <th className="px-3 py-2.5 text-right">Taxable</th>
                <th className="px-3 py-2.5 text-right">GST %</th>
                <th className="px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {invoice.items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-medium text-slate-900">{item.description}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-500">{item.hsn_code || '-'}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{item.quantity}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{item.dispatched_quantity}</td>
                  <td className="px-3 py-2.5 text-right">{formatCurrency(item.unit_price)}</td>
                  <td className="px-3 py-2.5 text-right">{formatCurrency(item.taxable_value)}</td>
                  <td className="px-3 py-2.5 text-right">{item.gst_rate}%</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Credit Notes Section */}
      {creditNotes && creditNotes.items.length > 0 && (
        <Card title="Credit Notes Against This Invoice">
          <div className="space-y-2 text-sm tabular-nums">
            {creditNotes.items.map((cn) => (
              <div
                key={cn.id}
                className="flex flex-wrap items-center justify-between p-3 rounded-md bg-slate-50 border border-slate-200"
              >
                <div>
                  <span className="font-mono font-semibold text-brand-700">{cn.credit_note_number}</span>{' '}
                  <Badge variant="info">{cn.credit_type}</Badge>{' '}
                  <span className="text-xs text-slate-500">· {cn.reason}</span>
                </div>
                <div className="font-semibold text-slate-900">
                  {formatCurrency(cn.total_amount)} ({cn.restock_items ? 'Stock Returned' : 'Financial Only'})
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Traceability Chain */}
      {trace && trace.chain.length > 0 && (
        <Card title="Document Audit Traceability" icon={<ClockIcon className="w-4 h-4" />}>
          <Timeline
            steps={trace.chain.map((step) => ({
              title: step.step,
              reference: step.reference,
              status: step.status,
              done: step.status !== 'DRAFT' && step.status !== 'CANCELLED',
            }))}
          />
          {trace.audit_events.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-200 space-y-1.5 text-xs">
              {trace.audit_events.slice(0, 5).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between text-slate-600">
                  <span>
                    <strong className="text-slate-900">{ev.action}</strong> by {ev.user_name || 'System'}
                  </span>
                  <span className="font-mono text-slate-500">{formatDateTime(ev.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Share Invoice Modal */}
      <Modal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title="Share GST Invoice"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-600">
            Use this secure tokenized PDF link to share <strong>{invoice.invoice_number}</strong> with the customer.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl);
                toast.success('Secure invoice link copied');
              }}
            >
              Copy
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center px-4 py-2 rounded-md text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Share via WhatsApp
            </a>
          </div>
        </div>
      </Modal>

      {/* Create & Post Dispatch Modal */}
      <Modal
        isOpen={dispatchModalOpen}
        onClose={() => setDispatchModalOpen(false)}
        title={`Create & Post Dispatch for ${invoice.invoice_number}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            dispatchMutation.mutate();
          }}
          className="space-y-4 text-sm"
        >
          <p className="text-slate-600">
            Posting this dispatch will validate finished-goods inventory and record negative <strong>DISPATCH</strong> stock movements atomically.
          </p>
          <div className="bg-slate-50 rounded-md p-3 space-y-1.5 border border-slate-200 tabular-nums">
            {invoice.items
              .filter((i) => i.remaining_quantity > 0)
              .map((i) => (
                <div key={i.id} className="flex justify-between">
                  <span className="font-medium text-slate-800">{i.description}</span>
                  <span className="font-semibold text-brand-600">
                    {i.remaining_quantity} {i.unit}
                  </span>
                </div>
              ))}
          </div>
          <Input
            label="Dispatch Notes (Optional)"
            placeholder="Vehicle no. / LR number..."
            value={dispatchNotes}
            onChange={(e) => setDispatchNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDispatchModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={dispatchMutation.isPending}>
              Confirm & Post Dispatch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Invoice Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Posted Invoice"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cancelMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-slate-600">
            Posted invoices cannot be deleted. Cancelling marks <strong>{invoice.invoice_number}</strong> as <strong>CANCELLED</strong> in the audit trail.
          </p>
          <Input
            label="Cancellation Reason *"
            required
            placeholder="e.g., Customer requested order amendment before dispatch"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelModalOpen(false)}>
              Back
            </Button>
            <Button type="submit" variant="danger" loading={cancelMutation.isPending}>
              Cancel Invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Credit Note Modal */}
      <Modal
        isOpen={cnModalOpen}
        onClose={() => setCnModalOpen(false)}
        title={`Issue Credit Note - ${invoice.invoice_number}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            cnMutation.mutate();
          }}
          className="space-y-4 text-sm"
        >
          <p className="text-slate-600">
            Posted invoices remain preserved. Financial Credit Notes adjust receivables without altering stock; Sales Returns optionally restore finished goods.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Credit Note Type</label>
            <select
              value={cnType}
              onChange={(e) => setCnType(e.target.value as 'FINANCIAL' | 'SALES_RETURN')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="FINANCIAL">FINANCIAL (Billing / Rate / Rebate adjustment - No stock move)</option>
              <option value="SALES_RETURN">SALES_RETURN (Physical return - Finished Goods Restock)</option>
            </select>
          </div>
          {cnType === 'SALES_RETURN' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cnRestock}
                onChange={(e) => setCnRestock(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Restock Finished Goods into Inventory Ledger (SALES_RETURN)
            </label>
          )}
          <Input
            label="Taxable Credit Amount (leave blank for full remaining)"
            type="number"
            step="0.01"
            min="0.01"
            placeholder={`Max taxable: ${invoice.taxable_value}`}
            value={cnTaxable}
            onChange={(e) => setCnTaxable(e.target.value)}
          />
          <Input
            label="Reason *"
            required
            placeholder="e.g., Damaged transit cartons / Billing correction"
            value={cnReason}
            onChange={(e) => setCnReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCnModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={cnMutation.isPending}>Post Credit Note</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
