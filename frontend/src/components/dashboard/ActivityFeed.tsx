import { Link } from 'react-router-dom';
import type { AuditLog } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { ClockIcon } from '@/components/ui/Icons';

function formatTimeOnly(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function humanizeAction(action: string): string {
  return action
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function actionVariant(action: string): 'success' | 'warning' | 'danger' | 'info' | 'default' {
  if (action.includes('CANCEL') || action.includes('REJECT') || action.includes('FAILED')) return 'danger';
  if (action.includes('POST') || action.includes('APPROVE') || action === 'CREATE') return 'success';
  if (action.includes('SUBMIT') || action.includes('ALLOCATE')) return 'info';
  return 'default';
}

export function ActivityFeed({ logs }: { logs: AuditLog[] }) {
  return (
    <section className="bg-white rounded-md border border-slate-300/80 overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClockIcon className="w-4 h-4 text-slate-500" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Operational Activity</h3>
            <p className="text-xs text-slate-500">Latest audited ledger & workflow events</p>
          </div>
        </div>
        <Link to="/audit-logs" className="text-xs font-semibold text-brand-600 hover:underline">
          Full Trail
        </Link>
      </div>

      {logs.length === 0 ? (
        <div className="p-6 text-xs text-slate-500">
          No operational events recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {logs.slice(0, 7).map((log) => (
            <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
              <div className="flex items-start gap-3 min-w-0">
                <div className="text-right font-mono shrink-0 w-12">
                  <div className="font-semibold text-slate-900">{formatTimeOnly(log.timestamp)}</div>
                  <div className="text-[10px] text-slate-500">{formatDateShort(log.timestamp)}</div>
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {humanizeAction(log.action)}{' '}
                    {log.entity_type && (
                      <span className="font-normal text-slate-600">
                        ({log.entity_type.replace(/_/g, ' ')})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {log.user_name || 'System'}
                    {log.entity_id ? ` · Ref ${log.entity_id.slice(0, 8)}` : ''}
                  </div>
                </div>
              </div>
              <Badge variant={actionVariant(log.action)}>{log.entity_type || 'SYS'}</Badge>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
