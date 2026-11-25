import { useQuery } from '@tanstack/react-query';
import { reconciliationService } from '@/services/finance.service';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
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

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-300/80">
        <div>
          <h1 className="text-xl font-bold text-slate-900">System Health and Audit Reconciliation</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Cross-module consistency checks across Sales, Dispatch, Purchases, Production, Costing, Stock, and Receivables
          </p>
        </div>
        <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void refetch()}>
          Re-run Checks
        </Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-base font-bold text-slate-900">{data.overall_status}</div>
            <div className="text-xs text-slate-600 mt-0.5">
              Verified {data.checks.length} cross-module accounting and stock invariants
            </div>
          </div>
          <Badge variant={data.healthy ? 'success' : 'danger'}>
            {data.healthy ? 'ALL CHECKS PASSED' : 'ISSUES DETECTED'}
          </Badge>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.checks.map((chk) => (
          <Card key={chk.key}>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-semibold text-slate-900">{chk.label.replace('↔', '<->')}</div>
              <Badge variant={chk.status === 'OK' ? 'success' : 'danger'}>
                {chk.status === 'OK' ? 'OK' : `${chk.issue_count} MISMATCH`}
              </Badge>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Records checked: {chk.checked_count}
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
