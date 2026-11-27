import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { financeReportService, reconciliationService } from '@/services/finance.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import { FilterBar } from '@/components/ui/FilterBar';
import {
  CheckCircleIcon,
  CreditCardIcon,
  DownloadIcon,
  FactoryIcon,
  ShoppingBagIcon,
} from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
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
      <PageHeader
        title="Month-End Audit and Export Package"
        subtitle="Period closing checklist and 12-report ZIP bundle (Excel and PDF)"
        breadcrumbs={[{ label: 'Audit' }, { label: 'Month-End' }]}
        actions={
          <Button loading={downloading} onClick={() => void handleDownloadPackage()}>
            <DownloadIcon className="w-4 h-4" />
            Generate Monthly Audit Package (.zip)
          </Button>
        }
      />

      <FilterBar label="Period">
        <div className="w-44">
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
        </div>
        <div className="w-32">
          <Select
            label="Year"
            value={String(year)}
            onChange={(e) => setYear(Number(e.target.value))}
            options={[2025, 2026, 2027].map((y) => ({ value: String(y), label: String(y) }))}
          />
        </div>
      </FilterBar>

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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label={`Sales (${data.period_label})`}
              value={formatCurrency(data.summary.sales_total)}
              context={`${data.summary.invoice_count} posted invoices`}
              tone="brand"
              icon={<ShoppingBagIcon className="w-4 h-4" />}
            />
            <MetricCard
              label="Purchases"
              value={formatCurrency(data.summary.purchase_total)}
              context={`${data.summary.purchase_count} receipts`}
              tone="neutral"
            />
            <MetricCard
              label="Collections"
              value={formatCurrency(data.summary.collections_total)}
              context={`Outstanding: ${formatCurrency(data.summary.outstanding_total)}`}
              tone="success"
              icon={<CreditCardIcon className="w-4 h-4" />}
            />
            <MetricCard
              label="Production Output"
              value={`${data.summary.good_output_packets} pkts`}
              context={`${data.summary.production_batches} batches · ${data.summary.variance_alerts} alerts`}
              tone={data.summary.variance_alerts > 0 ? 'warning' : 'success'}
              icon={<FactoryIcon className="w-4 h-4" />}
            />
          </div>

          <Card
            title={`Month-End Closing Checklist - ${data.period_label}`}
            actions={
              <Badge dot variant={data.ready_for_audit ? 'success' : 'danger'}>
                {data.status_label}
              </Badge>
            }
          >
            <div className="divide-y divide-slate-200">
              {data.checklist.map((item) => (
                <div key={item.key} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircleIcon className={`w-4 h-4 ${item.passed ? 'text-emerald-600' : 'text-red-600'}`} />
                    <span className="font-medium text-slate-800">{item.label}</span>
                  </div>
                  <Badge dot variant={item.passed ? 'success' : 'danger'}>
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
