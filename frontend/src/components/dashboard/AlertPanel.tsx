import { Link } from 'react-router-dom';
import type { OwnerDashboard } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { AlertTriangleIcon, CheckCircleIcon } from '@/components/ui/Icons';

export function AlertPanel({ ownerData }: { ownerData: OwnerDashboard }) {
  const alerts: {
    id: string;
    title: string;
    detail: string;
    to: string;
    actionLabel: string;
    severity: 'danger' | 'warning' | 'info';
  }[] = [];

  if (ownerData.sales.pending_approval > 0) {
    alerts.push({
      id: 'orders-review',
      title: `${ownerData.sales.pending_approval} sales order(s) awaiting stock verification`,
      detail: 'Review order lines against available finished goods and approve or reject.',
      to: '/orders',
      actionLabel: 'Review Orders',
      severity: 'info',
    });
  }

  for (const va of ownerData.production.variance_alerts.slice(0, 3)) {
    alerts.push({
      id: `var-${va.production_run_id}-${va.label}`,
      title: `${va.product_name} variance ${va.variance_pct > 0 ? `+${va.variance_pct}%` : `${va.variance_pct}%`}`,
      detail: `${va.production_number} - ${va.label}`,
      to: `/production/${va.production_run_id}`,
      actionLabel: 'Inspect Run',
      severity: va.severity === 'HIGH' ? 'danger' : 'warning',
    });
  }

  if (ownerData.inventory.low_stock_count > 0) {
    alerts.push({
      id: 'low-stock',
      title: `${ownerData.inventory.low_stock_count} material(s) below reorder level`,
      detail: ownerData.inventory.low_stock_items
        .slice(0, 3)
        .map((i) => `${i.item_name} (${i.current_quantity} ${i.unit})`)
        .join(', '),
      to: '/purchases/new',
      actionLabel: 'Create Purchase',
      severity: 'danger',
    });
  }

  if (!ownerData.audit.healthy) {
    alerts.push({
      id: 'audit-mismatch',
      title: `Audit reconciliation status: ${ownerData.audit.overall_status}`,
      detail: 'Run system reconciliation checks to isolate ledger discrepancies.',
      to: '/reconciliation',
      actionLabel: 'Open Reconciliation',
      severity: 'danger',
    });
  }

  return (
    <section className="bg-white rounded-md border border-slate-300/80 overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {alerts.length > 0 ? (
            <AlertTriangleIcon className="w-4 h-4 text-amber-600" />
          ) : (
            <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
          )}
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Requires Attention</h3>
            <p className="text-xs text-slate-500">Actionable operational exceptions</p>
          </div>
        </div>
        <Badge variant={alerts.length > 0 ? 'warning' : 'success'} dot>
          {alerts.length > 0 ? `${alerts.length} Active` : 'All Clear'}
        </Badge>
      </div>

      {alerts.length === 0 ? (
        <div className="p-6 text-xs text-slate-600 flex items-center gap-2">
          <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>No pending variances, stock shortages, or reconciliation exceptions.</span>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {alerts.map((alert) => (
            <div key={alert.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={alert.severity} dot>
                    {alert.severity === 'danger' ? 'Critical' : alert.severity === 'warning' ? 'Alert' : 'Queue'}
                  </Badge>
                  <span className="text-xs font-semibold text-slate-900">{alert.title}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-snug">{alert.detail}</p>
              </div>
              <Link
                to={alert.to}
                className="shrink-0 inline-flex items-center justify-center px-2.5 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors"
              >
                {alert.actionLabel}
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
