import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { reconciliationService } from '@/services/finance.service';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { getApiErrorMessage } from '@/utils/format';

export default function ReconciliationPage() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['system-reconciliation'],
    queryFn: reconciliationService.getSystemCheck,
  });

  if (isLoading) return <LoadingSpinner message="Running cross-module reconciliation..." />;
  if (error || !data) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(error, 'Failed to run reconciliation')}
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">System Health & Audit Reconciliation</h1>
            <p className="text-xs text-slate-500">
              Cross-module consistency checks across Sales, Dispatch, Purchases, Production, Costing, Stock & AR
            </p>
          </div>
        </div>
        <Button size="sm" variant="secondary" loading={isFetching} onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4" />
          Re-run Checks
        </Button>
      </div>

      <Card>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {data.healthy ? (
              <CheckCircle2 className="w-7 h-7 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-7 h-7 text-rose-600" />
            )}
            <div>
              <div className="text-lg font-bold text-slate-900">{data.overall_status}</div>
              <div className="text-xs text-slate-500">
                Verified {data.checks.length} cross-module invariants
              </div>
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
              <div className="font-semibold text-slate-900">{chk.label}</div>
              <Badge variant={chk.status === 'OK' ? 'success' : 'danger'}>
                {chk.status === 'OK' ? '✓ OK' : `${chk.issue_count} Mismatch`}
              </Badge>
            </div>
            <div className="text-xs text-slate-500">
              Records checked: {chk.checked_count}
            </div>
            {chk.issues.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2">
                {chk.issues.map((iss, i) => (
                  <div key={i} className="text-xs text-rose-700 bg-red-50 px-2.5 py-1.5 rounded">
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
