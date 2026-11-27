import { useQuery } from '@tanstack/react-query';
import { reconciliationService } from '@/services/finance.service';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/utils/format';

export default function ReconciliationPage() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['system-reconciliation'],
    queryFn: reconciliationService.getSystemCheck,
  });

  if (isLoading) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <ErrorAlert
        title="Reconciliation Failed"
        message={getApiErrorMessage(error, 'Failed to run cross-module reconciliation')}
        onRetry={() => void refetch()}
      />
    );
  }

  const passedCount = data.checks.filter((c) => c.status === 'OK').length;
  const issueTotal = data.checks.reduce((s, c) => s + c.issue_count, 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="System Health & Audit Reconciliation"
        subtitle="Cross-module consistency checks across Sales, Dispatch, Purchases, Production, Costing, Stock, and Receivables"
        breadcrumbs={[{ label: 'Audit' }, { label: 'Reconciliation' }]}
        badge={
          <Badge dot variant={data.healthy ? 'success' : 'danger'}>
            {data.healthy ? 'All Checks Passed' : 'Issues Detected'}
          </Badge>
        }
        actions={
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void refetch()}>
            <RefreshIcon className="w-3.5 h-3.5" />
            Re-run Checks
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="Overall Status"
          value={data.overall_status}
          context={`${passedCount} / ${data.checks.length} invariants passed`}
          tone={data.healthy ? 'success' : 'danger'}
          icon={data.healthy ? <ShieldCheckIcon className="w-4 h-4" /> : <AlertTriangleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Checks Executed"
          value={data.checks.length}
          context="Automated double-entry invariants"
          tone="brand"
          icon={<CheckCircleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Total Mismatches"
          value={issueTotal}
          context={issueTotal === 0 ? 'Zero ledger discrepancies' : 'Requires audit review'}
          tone={issueTotal === 0 ? 'success' : 'danger'}
          icon={<AlertTriangleIcon className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.checks.map((chk) => (
          <Card key={chk.key}>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-semibold text-slate-900">{chk.label.replace('↔', '<->')}</div>
              <Badge dot variant={chk.status === 'OK' ? 'success' : 'danger'}>
                {chk.status === 'OK' ? 'OK' : `${chk.issue_count} MISMATCH`}
              </Badge>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Records verified: <strong>{chk.checked_count}</strong>
            </div>
            {chk.issues.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2">
                {chk.issues.map((iss, i) => (
                  <div key={i} className="text-xs text-red-800 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded">
                    <strong>{iss.reference}</strong>: {iss.detail}
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
