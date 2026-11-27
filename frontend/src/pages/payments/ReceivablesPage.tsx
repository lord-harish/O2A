import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { financeReportService, receivableService } from '@/services/finance.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorAlert } from '@/components/ui/ErrorAlert';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  CreditCardIcon,
  DownloadIcon,
} from '@/components/ui/Icons';
import { MetricCard } from '@/components/ui/MetricCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { ReportSkeleton } from '@/components/ui/Skeleton';

export default function ReceivablesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState<'customers' | 'invoices' | 'ageing'>('customers');

  const { data: ar, isLoading: arLoading, error: arErr, refetch } = useQuery({
    queryKey: ['receivables'],
    queryFn: () => receivableService.getSummary(),
  });

  const { data: ageing, isLoading: ageLoading } = useQuery({
    queryKey: ['receivables-ageing'],
    queryFn: () => receivableService.getAgeing(),
  });

  const handleExport = async (fmt: 'csv' | 'xlsx' | 'pdf') => {
    try {
      if (tab === 'ageing') {
        await financeReportService.downloadReport('receivables/ageing', fmt, 'receivable-ageing');
      } else {
        await financeReportService.downloadReport('receivables', fmt, 'receivables-report');
      }
      toast.success(`Exported ${fmt.toUpperCase()}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Export failed'));
    }
  };

  if (arLoading || ageLoading) return <ReportSkeleton />;
  if (arErr) {
    return (
      <ErrorAlert
        title="Unable to load receivables"
        message={getApiErrorMessage(arErr, 'Failed to load receivables')}
        onRetry={() => void refetch()}
      />
    );
  }

  const grand = ageing?.grand_total;
  const totalAgeing = Math.max(0.01, grand?.total ?? ar?.total_outstanding ?? 0);
  const buckets = grand
    ? [
        { label: 'Current', val: grand.current, bar: 'bg-emerald-600' },
        { label: '1-30 Days', val: grand.days_1_30, bar: 'bg-sky-600' },
        { label: '31-60 Days', val: grand.days_31_60, bar: 'bg-amber-500' },
        { label: '61-90 Days', val: grand.days_61_90, bar: 'bg-orange-600' },
        { label: '90+ Days', val: grand.days_90_plus, bar: 'bg-red-600' },
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Receivables and Ageing"
        subtitle="Transaction-derived customer balances from posted invoices, credit notes, and collections"
        breadcrumbs={[{ label: 'Sales' }, { label: 'Receivables' }]}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => navigate('/receivables/statement')}>
              Customer Statements
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void handleExport('csv')}>
              <DownloadIcon className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void handleExport('xlsx')}>
              <DownloadIcon className="w-3.5 h-3.5" /> Excel
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void handleExport('pdf')}>
              <DownloadIcon className="w-3.5 h-3.5" /> PDF
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="Total Collected"
          value={formatCurrency(ar?.total_collected ?? 0)}
          context="Posted & allocated customer receipts"
          tone="success"
          icon={<CheckCircleIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Total Outstanding"
          value={formatCurrency(ar?.total_outstanding ?? 0)}
          context={`${ar?.invoices?.filter((i) => i.outstanding_amount > 0).length ?? 0} open invoice(s)`}
          tone="brand"
          icon={<CreditCardIcon className="w-4 h-4" />}
        />
        <MetricCard
          label="Overdue Receivables"
          value={formatCurrency(ar?.total_overdue ?? 0)}
          delta={(ar?.total_overdue ?? 0) > 0 ? 'Action Required' : 'Current'}
          deltaTone={(ar?.total_overdue ?? 0) > 0 ? 'negative' : 'positive'}
          tone={(ar?.total_overdue ?? 0) > 0 ? 'danger' : 'success'}
          icon={(ar?.total_overdue ?? 0) > 0 ? <AlertTriangleIcon className="w-4 h-4" /> : <ClockIcon className="w-4 h-4" />}
        />
      </div>

      {buckets.length > 0 && (
        <Card title="Receivables Ageing Distribution" subtitle="Proportion of outstanding debt across ageing buckets">
          <div className="space-y-3 tabular-nums">
            <div className="h-3 w-full rounded bg-slate-100 overflow-hidden flex">
              {buckets.map((b) => {
                const pct = (b.val / totalAgeing) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={b.label}
                    className={`${b.bar} h-full border-r border-white last:border-r-0`}
                    style={{ width: `${pct}%` }}
                    title={`${b.label}: ${formatCurrency(b.val)}`}
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              {buckets.map((b) => (
                <div key={b.label} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className={`w-2 h-2 rounded-sm ${b.bar}`} />
                    <span>{b.label}</span>
                  </div>
                  <div className="font-bold text-slate-900 mt-1">{formatCurrency(b.val)}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      <div className="flex gap-2 border-b border-slate-300/80 pb-2">
        {[
          { id: 'customers', label: 'Customer Balances' },
          { id: 'invoices', label: 'Invoice Statuses' },
          { id: 'ageing', label: 'Ageing Buckets' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'customers' | 'invoices' | 'ageing')}
            className={`px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-wide transition-colors ${
              tab === t.id
                ? 'bg-brand-600 text-white'
                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'customers' && (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5 text-right">Invoices</th>
                  <th className="px-4 py-2.5 text-right">Invoiced</th>
                  <th className="px-4 py-2.5 text-right">Credited</th>
                  <th className="px-4 py-2.5 text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Outstanding</th>
                  <th className="px-4 py-2.5 text-right">Unallocated</th>
                  <th className="px-4 py-2.5">Statement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(ar?.customers ?? []).map((c) => (
                  <tr key={c.customer_id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {c.customer_name} <span className="text-xs font-mono text-slate-500">({c.customer_code})</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">{c.invoice_count}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(c.invoiced_total)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(c.credited_total)}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-700">{formatCurrency(c.paid_total)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-red-700">
                      {formatCurrency(c.outstanding_total)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-amber-800">
                      {formatCurrency(c.unallocated_payments)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Link
                        to={`/receivables/statement?customerId=${c.customer_id}`}
                        className="text-brand-600 hover:underline text-xs font-semibold"
                      >
                        View Statement
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'invoices' && (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Due Date</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Paid / Credited</th>
                  <th className="px-4 py-2.5 text-right">Outstanding</th>
                  <th className="px-4 py-2.5">Pay Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(ar?.invoices ?? []).map((inv) => (
                  <tr key={inv.invoice_id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-brand-600">
                      <Link to={`/invoices/${inv.invoice_id}`} className="hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{inv.customer_name}</td>
                    <td className="px-4 py-2.5">{formatDate(inv.invoice_date)}</td>
                    <td className="px-4 py-2.5">{formatDate(inv.due_date)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(inv.grand_total)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(inv.paid_amount + inv.credited_amount)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(inv.outstanding_amount)}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        dot
                        variant={
                          inv.payment_status === 'PAID'
                            ? 'success'
                            : inv.payment_status === 'OVERDUE'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {inv.payment_status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'ageing' && (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="text-[11px] uppercase text-slate-600 bg-slate-100/90 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5 text-right">Current</th>
                  <th className="px-4 py-2.5 text-right">1-30 Days</th>
                  <th className="px-4 py-2.5 text-right">31-60 Days</th>
                  <th className="px-4 py-2.5 text-right">61-90 Days</th>
                  <th className="px-4 py-2.5 text-right">90+ Days</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(ageing?.items ?? []).map((row) => (
                  <tr key={row.customer_id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium">{row.customer_name}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(row.current)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(row.days_1_30)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(row.days_31_60)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(row.days_61_90)}</td>
                    <td className="px-4 py-2.5 text-right text-red-700">{formatCurrency(row.days_90_plus)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(row.total)}</td>
                  </tr>
                ))}
                {ageing && (
                  <tr className="bg-slate-100 font-bold text-slate-900">
                    <td className="px-4 py-2.5">Grand Total</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(ageing.grand_total.current)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(ageing.grand_total.days_1_30)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(ageing.grand_total.days_31_60)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(ageing.grand_total.days_61_90)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(ageing.grand_total.days_90_plus)}</td>
                    <td className="px-4 py-2.5 text-right">{formatCurrency(ageing.grand_total.total)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
