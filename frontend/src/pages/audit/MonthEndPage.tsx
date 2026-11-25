import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { financeReportService, reconciliationService } from '@/services/finance.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { DownloadIcon } from '@/components/ui/Icons';
import { Select } from '@/components/ui/Select';
import { ReportSkeleton } from '@/components/ui/Skeleton';

export default function MonthEndPage() {
  const toast = useToast();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [downloading, setDownloading] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['month-end', year, month],
    queryFn: () => reconciliationService.getMonthEnd(year, month, true),
  });

  const handleDownloadPackage = async () => {
    setDownloading(true);
    try {
      await financeReportService.downloadAuditPackageZip(year, month);
      toast.success('Downloaded 12-Report Monthly Audit Package (.zip)');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to generate Monthly Audit Package'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-300/80">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Month-End Audit and Export Package</h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Period reconciliation checklist and 12-report ZIP bundle (Excel and PDF)
          </p>
        </div>

        <Button loading={downloading} onClick={() => void handleDownloadPackage()}>
          <DownloadIcon className="w-4 h-4" />
          Generate Monthly Audit Package (.zip)
        </Button>
      </div>

      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
          <Select
            label="Month"
            value={String(month)}
            onChange={(e) => setMonth(Number(e.target.value))}
            options={[
              { value: '1', label: 'January' },
              { value: '2', label: 'February' },
              { value: '3', label: 'March' },
              { value: '4', label: 'April' },
              { value: '5', label: 'May' },
              { value: '6', label: 'June' },
              { value: '7', label: 'July' },
              { value: '8', label: 'August' },
              { value: '9', label: 'September' },
              { value: '10', label: 'October' },
              { value: '11', label: 'November' },
              { value: '12', label: 'December' },
            ]}
          />
          <Select
            label="Year"
            value={String(year)}
            onChange={(e) => setYear(Number(e.target.value))}
            options={[2025, 2026, 2027].map((y) => ({ value: String(y), label: String(y) }))}
          />
        </div>
      </Card>

      {isLoading && <ReportSkeleton />}
      {error && (
        <ErrorAlert
          title="Month-End Check Failed"
          message={getApiErrorMessage(error, 'Failed to load month-end report')}
          onRetry={() => void refetch()}
        />
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sales ({data.period_label})</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(data.summary.sales_total)}</div>
              <div className="text-xs text-slate-600 mt-1">{data.summary.invoice_count} invoices</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Purchases</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(data.summary.purchase_total)}</div>
              <div className="text-xs text-slate-600 mt-1">{data.summary.purchase_count} receipts</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Collections</div>
              <div className="text-xl font-bold text-emerald-800 mt-1">{formatCurrency(data.summary.collections_total)}</div>
              <div className="text-xs text-slate-600 mt-1">Outstanding: {formatCurrency(data.summary.outstanding_total)}</div>
            </Card>
            <Card>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Production Output</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{data.summary.good_output_packets} pkts</div>
              <div className="text-xs text-slate-600 mt-1">
                {data.summary.production_batches} batches | {data.summary.variance_alerts} alerts
              </div>
            </Card>
          </div>

          <Card
            title={`Month-End Closing Checklist - ${data.period_label}`}
            actions={
              <Badge variant={data.ready_for_audit ? 'success' : 'danger'}>
                {data.status_label}
              </Badge>
            }
          >
            <div className="divide-y divide-slate-200">
              {data.checklist.map((item) => (
                <div key={item.key} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-800">{item.label}</span>
                  <Badge variant={item.passed ? 'success' : 'danger'}>
                    {item.passed ? 'PASSED' : 'ACTION REQUIRED'}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">12-Report Audit Package Contents</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Sales Register, GST Outward, Purchases, Stock Summary, Stock Ledger, Production, Variance, Costing, Payments, Receivables, Ageing, and Audit Summary (Excel and PDF).
                </p>
              </div>
              <Button variant="secondary" loading={downloading} onClick={() => void handleDownloadPackage()}>
                <DownloadIcon className="w-4 h-4" />
                Download ZIP
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
