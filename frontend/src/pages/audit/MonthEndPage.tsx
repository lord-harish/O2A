import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, Download, FileArchive, XCircle } from 'lucide-react';
import { financeReportService, reconciliationService } from '@/services/finance.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Select } from '@/components/ui/Select';

export default function MonthEndPage() {
  const toast = useToast();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [downloading, setDownloading] = useState(false);

  const { data, isLoading, error } = useQuery({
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarCheck className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Month-End Audit Dashboard & Package</h1>
            <p className="text-xs text-slate-500">
              Period reconciliation checklist and 12-report ZIP audit bundle (PDF + Excel)
            </p>
          </div>
        </div>

        <Button loading={downloading} onClick={handleDownloadPackage}>
          <FileArchive className="w-4 h-4" />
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

      {isLoading && <LoadingSpinner message="Evaluating month-end checks..." />}
      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {getApiErrorMessage(error, 'Failed to load month-end report')}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card>
              <div className="text-xs text-slate-500">Sales ({data.period_label})</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {formatCurrency(data.summary.sales_total)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{data.summary.invoice_count} invoices</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Purchases</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {formatCurrency(data.summary.purchase_total)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{data.summary.purchase_count} receipts</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Collections</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">
                {formatCurrency(data.summary.collections_total)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Outstanding: {formatCurrency(data.summary.outstanding_total)}</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Production Output</div>
              <div className="text-xl font-bold text-indigo-700 mt-1">
                {data.summary.good_output_packets} pkts
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {data.summary.production_batches} batches · {data.summary.variance_alerts} variance alerts
              </div>
            </Card>
          </div>

          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Month-End Closing Checklist — {data.period_label}
              </h2>
              <Badge variant={data.ready_for_audit ? 'success' : 'danger'}>
                {data.status_label}
              </Badge>
            </div>
            <div className="space-y-2">
              {data.checklist.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    {item.passed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                    <span className="font-medium text-slate-800">{item.label}</span>
                  </div>
                  <Badge variant={item.passed ? 'success' : 'danger'}>
                    {item.passed ? 'PASSED' : 'ACTION REQUIRED'}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  12-Report Audit Package Contents
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Sales Register, GST Outward, Purchases, Stock Summary, Stock Ledger, Production, Variance, Costing, Payments, Receivables, Ageing & Audit Summary (both Excel & PDF).
                </p>
              </div>
              <Button variant="secondary" loading={downloading} onClick={handleDownloadPackage}>
                <Download className="w-4 h-4" />
                Download ZIP
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
