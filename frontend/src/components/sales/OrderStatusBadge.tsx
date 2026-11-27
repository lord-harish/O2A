import { Badge } from '@/components/ui/Badge';

const STATUS_MAP: Record<
  string,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'info' | 'default' }
> = {
  DRAFT: { label: 'Draft', variant: 'default' },
  SUBMITTED: { label: 'Pending Review', variant: 'warning' },
  UNDER_REVIEW: { label: 'Under Review', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'info' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  INVOICED: { label: 'Invoiced', variant: 'info' },
  PARTIALLY_DISPATCHED: { label: 'Partial Dispatch', variant: 'warning' },
  DISPATCHED: { label: 'Dispatched', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  POSTED: { label: 'Posted', variant: 'success' },
  CREDITED: { label: 'Credited', variant: 'info' },
  UNPAID: { label: 'Unpaid', variant: 'warning' },
  PARTIALLY_PAID: { label: 'Partial Payment', variant: 'warning' },
  PAID: { label: 'Paid', variant: 'success' },
  OVERDUE: { label: 'Overdue', variant: 'danger' },
};

export function OrderStatusBadge({ status }: { status: string }) {
  const cfg = STATUS_MAP[status] ?? { label: status, variant: 'default' as const };
  return (
    <Badge variant={cfg.variant} dot>
      {cfg.label}
    </Badge>
  );
}
