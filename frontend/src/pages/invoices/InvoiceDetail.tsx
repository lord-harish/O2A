import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Copy,
  Download,
  FileMinus2,
  Send,
  Share2,
  XCircle,
} from 'lucide-react';
import { dispatchService, invoiceService } from '@/services/sales.service';
import { creditNoteService } from '@/services/finance.service';
import { auditLogService } from '@/services/dashboard.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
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

  const { data: invoice, isLoading, error } = useQuery({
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

  if (isLoading) return <LoadingSpinner message="Loading invoice..." />;

  if (error || !invoice) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(error, 'Invoice not found')}
      </div>
    );
  }

  const shareUrl = invoiceService.getSharePdfUrl(invoice.share_token);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `GST Invoice ${invoice.invoice_number} (${formatCurrency(invoice.grand_total)}) from O2A: ${shareUrl}`
  )}`;
  const hasRemainingToDispatch = invoice.items.some((i) => i.remaining_quantity > 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/invoices')}>
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 font-mono">
                {invoice.invoice_number}
              </h1>
              <OrderStatusBadge status={invoice.status} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Date: {formatDate(invoice.invoice_date)} · Order: {invoice.order_number} · Place of Supply: {invoice.place_of_supply}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void handleDownloadPdf()}>
            <Download className="w-4 h-4" />
            Download PDF
          </Button>
          <Button variant="secondary" onClick={() => setShareModalOpen(true)}>
            <Share2 className="w-4 h-4" />
            Share
          </Button>
          {isAdmin && invoice.status === 'POSTED' && hasRemainingToDispatch && (
            <Button onClick={() => setDispatchModalOpen(true)}>
              <Send className="w-4 h-4" />
              Create Dispatch
            </Button>
          )}
          {isAdmin && invoice.status === 'POSTED' && (
            <>
              <Button variant="secondary" onClick={() => setCnModalOpen(true)}>
                <FileMinus2 className="w-4 h-4" />
                Issue Credit Note
              </Button>
              <Button variant="danger" onClick={() => setCancelModalOpen(true)}>
                <XCircle className="w-4 h-4" />
                Cancel Invoice
              </Button>
            </>
          )}
        </div>
      </div>

      {invoice.status === 'CANCELLED' && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          <div className="font-semibold">Invoice Cancelled</div>
          <p className="mt-1">Reason: {invoice.cancellation_reason}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Bill To">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Customer</dt>
              <dd className="font-semibold text-slate-900">{invoice.customer_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">State</dt>
              <dd>{invoice.customer_state || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">GSTIN</dt>
              <dd className="font-mono">{invoice.customer_gstin || 'Unregistered'}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Tax & Financial Summary">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Financial Year</dt>
              <dd className="font-medium">{invoice.financial_year}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Taxable Value</dt>
              <dd>{formatCurrency(invoice.taxable_value)}</dd>
            </div>
            {invoice.cgst_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">CGST</dt>
                <dd>{formatCurrency(invoice.cgst_amount)}</dd>
              </div>
            )}
            {invoice.sgst_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">SGST</dt>
                <dd>{formatCurrency(invoice.sgst_amount)}</dd>
              </div>
            )}
            {invoice.igst_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">IGST</dt>
                <dd>{formatCurrency(invoice.igst_amount)}</dd>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-base">
              <dt>Grand Total</dt>
              <dd className="text-indigo-600">{formatCurrency(invoice.grand_total)}</dd>
            </div>
            <div className="flex justify-between text-xs pt-1">
              <dt className="text-slate-500">Due Date</dt>
              <dd>{invoice.due_date ? formatDate(invoice.due_date) : '—'}</dd>
            </div>
            <div className="flex justify-between text-xs">
              <dt className="text-slate-500">Paid / Credited</dt>
              <dd className="text-emerald-700 font-medium">
                {formatCurrency((invoice.paid_amount ?? 0) + (invoice.credited_amount ?? 0))}
              </dd>
            </div>
            <div className="flex justify-between text-xs font-semibold">
              <dt className="text-slate-500">Outstanding ({invoice.payment_status})</dt>
              <dd className="text-rose-600">{formatCurrency(invoice.outstanding_amount ?? 0)}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card title="Invoice Line Items">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Item</th>
                <th className="py-2 px-3">HSN</th>
                <th className="py-2 px-3 text-right">Qty</th>
                <th className="py-2 px-3 text-right">Dispatched</th>
                <th className="py-2 px-3 text-right">Rate</th>
                <th className="py-2 px-3 text-right">Taxable</th>
                <th className="py-2 px-3 text-right">GST %</th>
                <th className="py-2 pl-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{item.description}</td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-500">{item.hsn_code || '—'}</td>
                  <td className="py-2.5 px-3 text-right">{item.quantity}</td>
                  <td className="py-2.5 px-3 text-right text-slate-600">{item.dispatched_quantity}</td>
                  <td className="py-2.5 px-3 text-right">{formatCurrency(item.unit_price)}</td>
                  <td className="py-2.5 px-3 text-right">{formatCurrency(item.taxable_value)}</td>
                  <td className="py-2.5 px-3 text-right">{item.gst_rate}%</td>
                  <td className="py-2.5 pl-3 text-right font-semibold">{formatCurrency(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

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
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl);
                toast.success('Secure invoice link copied');
              }}
            >
              <Copy className="w-4 h-4" />
              Copy
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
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
          <div className="bg-slate-50 rounded-lg p-3 space-y-1.5 border border-slate-200">
            {invoice.items
              .filter((i) => i.remaining_quantity > 0)
              .map((i) => (
                <div key={i.id} className="flex justify-between">
                  <span className="font-medium text-slate-800">{i.description}</span>
                  <span className="font-semibold text-indigo-600">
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

      {/* Credit Notes Section */}
      {creditNotes && creditNotes.items.length > 0 && (
        <Card title="Credit Notes Against This Invoice">
          <div className="space-y-2 text-sm">
            {creditNotes.items.map((cn) => (
              <div key={cn.id} className="flex flex-wrap items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <span className="font-mono font-semibold text-indigo-700">{cn.credit_note_number}</span>{' '}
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
        <Card title="Audit Traceability Chain">
          <div className="flex flex-wrap gap-2">
            {trace.chain.map((step, i) => (
              <div key={i} className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                <div className="text-slate-500">{step.step}</div>
                <div className="font-semibold text-slate-900">{step.reference}</div>
              </div>
            ))}
          </div>
          {isAdmin && invoice.outstanding_amount > 0 && (
            <div className="mt-3">
              <Link to="/payments/new" className="text-xs font-medium text-indigo-600 hover:underline">
                Record Payment against this invoice →
              </Link>
            </div>
          )}
        </Card>
      )}

      {/* Issue Credit Note Modal */}
      <Modal
        isOpen={cnModalOpen}
        onClose={() => setCnModalOpen(false)}
        title={`Issue Credit Note — ${invoice.invoice_number}`}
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="FINANCIAL">FINANCIAL (Billing / Rate / Rebate adjustment — No stock move)</option>
              <option value="SALES_RETURN">SALES_RETURN (Physical return — Finished Goods Restock)</option>
            </select>
          </div>
          {cnType === 'SALES_RETURN' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cnRestock}
                onChange={(e) => setCnRestock(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Restock Finished Goods into Inventory Ledger (`SALES_RETURN`)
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
