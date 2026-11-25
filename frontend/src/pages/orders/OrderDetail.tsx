import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Pencil,
  Send,
  XCircle,
} from 'lucide-react';
import { invoiceService, orderService } from '@/services/sales.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [invoicePreviewOpen, setInvoicePreviewOpen] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editReason, setEditReason] = useState('');
  const [editItems, setEditItems] = useState<
    { product_id: string; name: string; quantity: number; unit_price: number }[]
  >([]);

  const { data: order, isLoading, error } = useQuery({
    queryKey: ['order', id],
    queryFn: () => orderService.getById(id!),
    enabled: Boolean(id),
  });

  const { data: stockCheck } = useQuery({
    queryKey: ['order-stock-check', id, order?.status, order?.updated_at],
    queryFn: () => orderService.stockCheck(id!),
    enabled: Boolean(id && isAdmin && order && ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(order.status)),
  });

  const submitMutation = useMutation({
    mutationFn: () => orderService.submit(id!),
    onSuccess: () => {
      toast.success('Order submitted for verification');
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const approveMutation = useMutation({
    mutationFn: () => orderService.approve(id!),
    onSuccess: () => {
      toast.success('Order approved');
      setApproveDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['finished-stock'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Approval failed')),
  });

  const rejectMutation = useMutation({
    mutationFn: () => orderService.reject(id!, rejectionReason),
    onSuccess: () => {
      toast.success('Order rejected');
      setRejectModalOpen(false);
      setRejectionReason('');
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Rejection failed')),
  });

  const editMutation = useMutation({
    mutationFn: () =>
      orderService.update(id!, {
        edit_reason: editReason || 'Admin verification adjustment',
        items: editItems.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          unit_price: i.unit_price,
        })),
      }),
    onSuccess: () => {
      toast.success('Order updated and audited');
      setEditModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['order-stock-check', id] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update order')),
  });

  const invoiceMutation = useMutation({
    mutationFn: () => invoiceService.create(id!),
    onSuccess: (inv) => {
      toast.success(`GST Invoice ${inv.invoice_number} posted`);
      setInvoicePreviewOpen(false);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      navigate(`/invoices/${inv.id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to create invoice')),
  });

  if (isLoading) return <LoadingSpinner message="Loading order details..." />;

  if (error || !order) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(error, 'Sales order not found')}
      </div>
    );
  }

  const openEditModal = () => {
    setEditItems(
      order.items.map((i) => ({
        product_id: i.product_id,
        name: i.product_name || i.product_id,
        quantity: i.quantity,
        unit_price: i.unit_price,
      }))
    );
    setEditReason('');
    setEditModalOpen(true);
  };

  const canReview = isAdmin && ['SUBMITTED', 'UNDER_REVIEW'].includes(order.status);

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 font-mono">
                {order.order_number}
              </h1>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Order Date: {formatDate(order.order_date)} · Salesman: {order.salesman_name || '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {order.status === 'DRAFT' && (
            <Button loading={submitMutation.isPending} onClick={() => submitMutation.mutate()}>
              <Send className="w-4 h-4" />
              Submit Order
            </Button>
          )}
          {isAdmin && ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW'].includes(order.status) && (
            <Button variant="secondary" onClick={openEditModal}>
              <Pencil className="w-4 h-4" />
              Edit Order
            </Button>
          )}
          {canReview && (
            <>
              <Button variant="danger" onClick={() => setRejectModalOpen(true)}>
                <XCircle className="w-4 h-4" />
                Reject
              </Button>
              <Button
                disabled={stockCheck ? !stockCheck.all_sufficient : false}
                onClick={() => setApproveDialogOpen(true)}
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve Order
              </Button>
            </>
          )}
          {isAdmin && order.status === 'APPROVED' && (
            <Button onClick={() => setInvoicePreviewOpen(true)}>
              <FileText className="w-4 h-4" />
              Generate GST Invoice
            </Button>
          )}
          {order.invoice_id && (
            <Button onClick={() => navigate(`/invoices/${order.invoice_id}`)}>
              <FileText className="w-4 h-4" />
              View Invoice ({order.invoice_number})
            </Button>
          )}
        </div>
      </div>

      {/* Rejection Notice */}
      {order.status === 'REJECTED' && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          <div className="font-semibold">Order Rejected</div>
          <p className="mt-1">Reason: {order.rejection_reason}</p>
        </div>
      )}

      {/* Admin Stock Availability Check */}
      {isAdmin && stockCheck && (
        <Card title="Finished-Goods Stock Check">
          <div className="space-y-3">
            {stockCheck.items.map((item) => (
              <div
                key={item.product_id}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  item.sufficient
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-amber-50 border-amber-300'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {item.sufficient ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-sm text-slate-900">
                      {item.product_name} ({item.product_code})
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      On Hand: <strong>{item.on_hand}</strong> · Reserved by Other Orders:{' '}
                      <strong>{item.reserved_by_others}</strong> · Available:{' '}
                      <strong>{item.available}</strong> · Requested:{' '}
                      <strong>{item.requested}</strong>
                    </div>
                  </div>
                </div>
                <div className="text-sm font-bold">
                  {item.sufficient ? (
                    <span className="text-emerald-700">✓ AVAILABLE</span>
                  ) : (
                    <span className="text-red-700">
                      ⚠ SHORTAGE: {item.shortage}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Customer & Order Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Customer Details">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Customer</dt>
              <dd className="font-semibold text-slate-900">{order.customer_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Code</dt>
              <dd className="font-mono">{order.customer_code}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">State / Place of Supply</dt>
              <dd>{order.customer_state || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">GSTIN</dt>
              <dd className="font-mono">{order.customer_gstin || 'Unregistered'}</dd>
            </div>
          </dl>
        </Card>

        <Card title="Status Timeline">
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Created</dt>
              <dd>{formatDateTime(order.created_at)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Submitted</dt>
              <dd>{formatDateTime(order.submitted_at)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Approved</dt>
              <dd>{formatDateTime(order.approved_at)}</dd>
            </div>
            {order.invoice_number && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Invoice</dt>
                <dd className="font-mono font-semibold text-indigo-600">{order.invoice_number}</dd>
              </div>
            )}
          </dl>
        </Card>
      </div>

      {/* Line Items + Tax Totals */}
      <Card title="Order Items & GST Breakdown">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 px-3 text-right">Qty</th>
                <th className="py-2 px-3 text-right">Rate</th>
                <th className="py-2 px-3 text-right">Taxable</th>
                <th className="py-2 px-3 text-right">GST %</th>
                <th className="py-2 pl-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-4">
                    <div className="font-medium text-slate-900">
                      {item.product_name} {item.pack_size ? `(${item.pack_size})` : ''}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {item.product_code} {item.hsn_code ? `· HSN ${item.hsn_code}` : ''}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium">{item.quantity}</td>
                  <td className="py-2.5 px-3 text-right">{formatCurrency(item.unit_price)}</td>
                  <td className="py-2.5 px-3 text-right">{formatCurrency(item.taxable_value)}</td>
                  <td className="py-2.5 px-3 text-right">{item.gst_rate}%</td>
                  <td className="py-2.5 pl-3 text-right font-semibold text-slate-900">
                    {formatCurrency(item.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 flex justify-end">
          <dl className="w-full sm:w-72 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Taxable Value</dt>
              <dd className="font-medium">{formatCurrency(order.taxable_value)}</dd>
            </div>
            {order.cgst_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">CGST</dt>
                <dd>{formatCurrency(order.cgst_amount)}</dd>
              </div>
            )}
            {order.sgst_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">SGST</dt>
                <dd>{formatCurrency(order.sgst_amount)}</dd>
              </div>
            )}
            {order.igst_amount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">IGST</dt>
                <dd>{formatCurrency(order.igst_amount)}</dd>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
              <dt>Grand Total</dt>
              <dd className="text-indigo-600">{formatCurrency(order.grand_total)}</dd>
            </div>
          </dl>
        </div>
      </Card>

      {/* Approve Confirmation */}
      <ConfirmDialog
        isOpen={approveDialogOpen}
        onClose={() => setApproveDialogOpen(false)}
        onConfirm={() => approveMutation.mutate()}
        title="Approve Sales Order"
        message={`Approve order ${order.order_number} for ${order.customer_name} (${formatCurrency(order.grand_total)})? Stock will be reserved until dispatch.`}
        confirmText="Approve Order"
        variant="warning"
        loading={approveMutation.isPending}
      />

      {/* Reject Reason Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Sales Order"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            rejectMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-slate-600">
            Provide a reason for rejecting order <strong>{order.order_number}</strong>.
          </p>
          <Input
            label="Rejection Reason *"
            required
            placeholder="e.g., Insufficient stock (32 packets short)"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={rejectMutation.isPending}>
              Reject Order
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Order Modal (Admin) */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Edit Order ${order.order_number}`}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-3">
            {editItems.map((item, idx) => (
              <div key={item.product_id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-6 text-sm font-medium text-slate-800 pb-2">
                  {item.name}
                </div>
                <div className="col-span-3">
                  <Input
                    label="Qty"
                    type="number"
                    min={1}
                    step="1"
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...editItems];
                      next[idx] = { ...next[idx], quantity: Number(e.target.value) || 1 };
                      setEditItems(next);
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    label="Rate (₹)"
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={item.unit_price}
                    onChange={(e) => {
                      const next = [...editItems];
                      next[idx] = { ...next[idx], unit_price: Number(e.target.value) || 1 };
                      setEditItems(next);
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <Input
            label="Audit Reason for Edit *"
            required
            placeholder="e.g., Customer agreed revised quantity"
            value={editReason}
            onChange={(e) => setEditReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={editMutation.isPending}>
              Save & Recalculate
            </Button>
          </div>
        </form>
      </Modal>

      {/* Invoice Preview Modal before Posting */}
      <Modal
        isOpen={invoicePreviewOpen}
        onClose={() => setInvoicePreviewOpen(false)}
        title="GST Invoice Preview"
        size="lg"
      >
        <div className="space-y-4 text-sm">
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
            Once posted, this GST invoice cannot be deleted. Any future reversal requires cancellation or a credit-note workflow.
          </div>
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg">
            <div>
              <div className="text-xs text-slate-500">Bill To</div>
              <div className="font-semibold text-slate-900">{order.customer_name}</div>
              <div className="text-xs text-slate-500">
                GSTIN: {order.customer_gstin || 'Unregistered'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Place of Supply</div>
              <div className="font-semibold text-slate-900">{order.customer_state || '—'}</div>
              <div className="text-xs text-slate-500">Order: {order.order_number}</div>
            </div>
          </div>
          <div className="divide-y divide-slate-200 border rounded-lg px-3">
            {order.items.map((item) => (
              <div key={item.id} className="py-2 flex justify-between">
                <span>
                  {item.product_name} × {item.quantity} @ {formatCurrency(item.unit_price)}
                </span>
                <span className="font-semibold">{formatCurrency(item.line_total)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between font-bold text-base pt-2">
            <span>Invoice Total (incl. GST)</span>
            <span className="text-indigo-600">{formatCurrency(order.grand_total)}</span>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setInvoicePreviewOpen(false)}>
              Back
            </Button>
            <Button loading={invoiceMutation.isPending} onClick={() => invoiceMutation.mutate()}>
              Post Invoice
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
