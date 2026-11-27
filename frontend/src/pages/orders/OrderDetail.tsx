import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoiceService, orderService } from '@/services/sales.service';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiErrorMessage } from '@/utils/format';
import { OrderStatusBadge } from '@/components/sales/OrderStatusBadge';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DetailSection } from '@/components/ui/DetailSection';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  CreditCardIcon,
  FileTextIcon,
  ShoppingBagIcon,
  UsersIcon,
} from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { MetricCard } from '@/components/ui/MetricCard';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import { SummaryPanel } from '@/components/ui/SummaryPanel';
import { Timeline } from '@/components/ui/Timeline';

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

  const { data: order, isLoading, error, refetch } = useQuery({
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

  if (isLoading) return <DetailSkeleton />;

  if (error || !order) {
    return (
      <ErrorAlert
        title="Sales order not found"
        message={getApiErrorMessage(error, 'Failed to load sales order details')}
        onRetry={() => void refetch()}
      />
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
  const totalQty = order.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title={order.order_number}
        subtitle={`Customer: ${order.customer_name} | Salesman: ${order.salesman_name || '-'}`}
        breadcrumbs={[
          { label: 'Sales', to: '/orders' },
          { label: 'Orders', to: '/orders' },
          { label: order.order_number },
        ]}
        backTo="/orders"
        badge={<OrderStatusBadge status={order.status} />}
        actions={
          <>
            {order.status === 'DRAFT' && (
              <Button loading={submitMutation.isPending} onClick={() => submitMutation.mutate()}>
                Submit Order
              </Button>
            )}
            {isAdmin && ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW'].includes(order.status) && (
              <Button variant="secondary" onClick={openEditModal}>
                Edit Order
              </Button>
            )}
            {canReview && (
              <>
                <Button variant="danger" onClick={() => setRejectModalOpen(true)}>
                  Reject
                </Button>
                <Button
                  disabled={stockCheck ? !stockCheck.all_sufficient : false}
                  onClick={() => setApproveDialogOpen(true)}
                >
                  Approve Order
                </Button>
              </>
            )}
            {isAdmin && order.status === 'APPROVED' && (
              <Button onClick={() => setInvoicePreviewOpen(true)}>
                <FileTextIcon className="w-4 h-4" />
                Generate GST Invoice
              </Button>
            )}
            {order.invoice_id && (
              <Button onClick={() => navigate(`/invoices/${order.invoice_id}`)}>
                <FileTextIcon className="w-4 h-4" />
                View Invoice ({order.invoice_number})
              </Button>
            )}
          </>
        }
      />

      {/* Order Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Customer"
          value={order.customer_name || '-'}
          context={order.customer_state || 'State not specified'}
          tone="brand"
          icon={<UsersIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Order Date"
          value={formatDate(order.order_date)}
          context={`Salesman: ${order.salesman_name || '-'}`}
          tone="neutral"
          icon={<CalendarIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Line Volume"
          value={`${totalQty} units`}
          context={`${order.items.length} SKU line item(s)`}
          tone="neutral"
          icon={<ShoppingBagIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Grand Total"
          value={formatCurrency(order.grand_total)}
          context={`Taxable: ${formatCurrency(order.taxable_value)}`}
          tone="success"
          icon={<CreditCardIcon className="w-4 h-4" />}
        />
      </div>

      {/* Rejection Notice */}
      {order.status === 'REJECTED' && (
        <ErrorAlert
          title="Order Rejected"
          message={`Reason: ${order.rejection_reason}`}
        />
      )}

      {/* Admin Stock Availability Check */}
      {isAdmin && stockCheck && (
        <Card
          title="Finished-Goods Stock Availability Check"
          subtitle="Real-time comparison of on-hand balance minus competing reservations"
          actions={
            <Badge variant={stockCheck.all_sufficient ? 'success' : 'danger'} dot>
              {stockCheck.all_sufficient ? 'All Items Available' : 'Stock Shortage Detected'}
            </Badge>
          }
        >
          <div className="space-y-2.5">
            {stockCheck.items.map((item) => (
              <div
                key={item.product_id}
                className={`p-3.5 rounded-md border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  item.sufficient
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-amber-50 border-amber-300'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {item.sufficient ? (
                    <CheckCircleIcon className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangleIcon className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold text-sm text-slate-900">
                      {item.product_name}{' '}
                      <span className="font-mono text-xs text-slate-500">({item.product_code})</span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      On Hand: <strong>{item.on_hand}</strong> · Reserved by Others:{' '}
                      <strong>{item.reserved_by_others}</strong> · Available:{' '}
                      <strong>{item.available}</strong> · Requested: <strong>{item.requested}</strong>
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  {item.sufficient ? (
                    <Badge variant="success" dot>Available</Badge>
                  ) : (
                    <Badge variant="danger" dot>Shortage: {item.shortage}</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Customer Metadata & Order Status Timeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DetailSection
          title="Customer & Billing Details"
          fields={[
            { label: 'Customer Name', value: order.customer_name || '-' },
            { label: 'Customer Code', value: order.customer_code || '-', mono: true },
            { label: 'State / Place of Supply', value: order.customer_state || '-' },
            { label: 'GSTIN', value: order.customer_gstin || 'Unregistered', mono: true },
            ...(order.notes ? [{ label: 'Order Notes', value: order.notes, fullWidth: true }] : []),
          ]}
        />

        <Card title="Workflow Progress Timeline">
          <Timeline
            steps={[
              {
                title: 'Order Captured',
                timestamp: formatDateTime(order.created_at),
                status: 'Draft',
                done: true,
              },
              {
                title: 'Submitted for Review',
                timestamp: order.submitted_at ? formatDateTime(order.submitted_at) : null,
                status: order.submitted_at ? 'Submitted' : 'Pending',
                done: Boolean(order.submitted_at),
              },
              {
                title: 'Stock Verified & Approved',
                timestamp: order.approved_at ? formatDateTime(order.approved_at) : null,
                status: order.approved_at ? 'Approved' : order.status === 'REJECTED' ? 'Rejected' : 'Pending',
                done: Boolean(order.approved_at),
              },
              {
                title: 'GST Invoice Posted',
                reference: order.invoice_number || undefined,
                status: order.invoice_number ? 'Invoiced' : 'Pending',
                done: Boolean(order.invoice_number),
              },
            ]}
          />
        </Card>
      </div>

      {/* Line Items Table + GST Summary Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8">
          <Card title="Order Line Items" noPadding>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse tabular-nums">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Rate</th>
                    <th className="px-3 py-2.5 text-right">Taxable</th>
                    <th className="px-3 py-2.5 text-right">GST %</th>
                    <th className="px-4 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {order.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">
                          {item.product_name} {item.pack_size ? `(${item.pack_size})` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {item.product_code} {item.hsn_code ? `· HSN ${item.hsn_code}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">{item.quantity}</td>
                      <td className="px-3 py-2.5 text-right">{formatCurrency(item.unit_price)}</td>
                      <td className="px-3 py-2.5 text-right">{formatCurrency(item.taxable_value)}</td>
                      <td className="px-3 py-2.5 text-right">{item.gst_rate}%</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                        {formatCurrency(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <SummaryPanel
            title="GST & Order Summary"
            subtitle="Tax computed by server pricing rules"
            lines={[
              { label: 'Taxable Value', value: formatCurrency(order.taxable_value) },
              ...(order.cgst_amount > 0
                ? [{ label: 'CGST', value: formatCurrency(order.cgst_amount) }]
                : []),
              ...(order.sgst_amount > 0
                ? [{ label: 'SGST', value: formatCurrency(order.sgst_amount) }]
                : []),
              ...(order.igst_amount > 0
                ? [{ label: 'IGST', value: formatCurrency(order.igst_amount) }]
                : []),
              {
                label: 'Grand Total',
                value: formatCurrency(order.grand_total),
                emphasize: true,
                tone: 'brand',
              },
            ]}
          />
        </div>
      </div>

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
          <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs">
            Once posted, this GST invoice cannot be deleted. Any future reversal requires cancellation or a credit-note workflow.
          </div>
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-md border border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Bill To</div>
              <div className="font-semibold text-slate-900">{order.customer_name}</div>
              <div className="text-xs text-slate-500">
                GSTIN: {order.customer_gstin || 'Unregistered'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Place of Supply</div>
              <div className="font-semibold text-slate-900">{order.customer_state || '-'}</div>
              <div className="text-xs text-slate-500">Order: {order.order_number}</div>
            </div>
          </div>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md px-3 tabular-nums">
            {order.items.map((item) => (
              <div key={item.id} className="py-2 flex justify-between">
                <span>
                  {item.product_name} x {item.quantity} @ {formatCurrency(item.unit_price)}
                </span>
                <span className="font-semibold">{formatCurrency(item.line_total)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between font-semibold text-base pt-2 tabular-nums">
            <span>Invoice Total (incl. GST)</span>
            <span className="text-brand-600">{formatCurrency(order.grand_total)}</span>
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
