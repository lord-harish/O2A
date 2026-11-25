import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, IndianRupee } from 'lucide-react';
import { financeReportService, receivableService } from '@/services/finance.service';
import { useToast } from '@/contexts/ToastContext';
import { formatCurrency, formatDate, getApiErrorMessage } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export default function ReceivablesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState<'customers' | 'invoices' | 'ageing'>('customers');

  const { data: ar, isLoading: arLoading, error: arErr } = useQuery({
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

  if (arLoading || ageLoading) return <LoadingSpinner message="Loading receivables & ageing..." />;
  if (arErr) {
    return (
      <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {getApiErrorMessage(arErr, 'Failed to load receivables')}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <IndianRupee className="w-6 h-6 text-indigo-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Receivables & Ageing</h1>
            <p className="text-xs text-slate-500">
              Live customer balances derived from invoices, credit notes, and posted payments
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => navigate('/receivables/statement')}>
            Customer Statements
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleExport('csv')}>
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleExport('xlsx')}>
            <Download className="w-3.5 h-3.5" /> Excel
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleExport('pdf')}>
            <Download className="w-3.5 h-3.5" /> PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs text-slate-500">Total Collected</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {formatCurrency(ar?.total_collected ?? 0)}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Total Outstanding</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatCurrency(ar?.total_outstanding ?? 0)}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Overdue Receivables</div>
          <div className="text-2xl font-bold text-rose-600 mt-1">
            {formatCurrency(ar?.total_overdue ?? 0)}
          </div>
        </Card>
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'customers', label: 'Customer Balances' },
          { id: 'invoices', label: 'Invoice Statuses' },
          { id: 'ageing', label: 'Ageing Buckets' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'customers' | 'invoices' | 'ageing')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
              tab === t.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'customers' && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                <tr>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Invoices</th>
                  <th className="px-3 py-2 text-right">Invoiced</th>
                  <th className="px-3 py-2 text-right">Credited</th>
                  <th className="px-3 py-2 text-right">Paid</th>
                  <th className="px-3 py-2 text-right">Outstanding</th>
                  <th className="px-3 py-2 text-right">Unallocated</th>
                  <th className="px-3 py-2">Statement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ar?.customers ?? []).map((c) => (
                  <tr key={c.customer_id}>
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {c.customer_name} <span className="text-xs text-slate-400">({c.customer_code})</span>
                    </td>
                    <td className="px-3 py-2 text-right">{c.invoice_count}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.invoiced_total)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(c.credited_total)}</td>
                    <td className="px-3 py-2 text-right text-emerald-700">{formatCurrency(c.paid_total)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-rose-600">
                      {formatCurrency(c.outstanding_total)}
                    </td>
                    <td className="px-3 py-2 text-right text-amber-600">
                      {formatCurrency(c.unallocated_payments)}
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        to={`/receivables/statement?customerId=${c.customer_id}`}
                        className="text-indigo-600 hover:underline text-xs font-medium"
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
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                <tr>
                  <th className="px-3 py-2">Invoice #</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Due Date</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-3 py-2 text-right">Paid / Credited</th>
                  <th className="px-3 py-2 text-right">Outstanding</th>
                  <th className="px-3 py-2">Pay Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ar?.invoices ?? []).map((inv) => (
                  <tr key={inv.invoice_id}>
                    <td className="px-3 py-2 font-medium text-indigo-600">
                      <Link to={`/invoices/${inv.invoice_id}`} className="hover:underline">
                        {inv.invoice_number}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{inv.customer_name}</td>
                    <td className="px-3 py-2">{formatDate(inv.invoice_date)}</td>
                    <td className="px-3 py-2">{formatDate(inv.due_date)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(inv.grand_total)}</td>
                    <td className="px-3 py-2 text-right">
                      {formatCurrency(inv.paid_amount + inv.credited_amount)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatCurrency(inv.outstanding_amount)}
                    </td>
                    <td className="px-3 py-2">
                      <Badge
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
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                <tr>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Current</th>
                  <th className="px-3 py-2 text-right">1–30 Days</th>
                  <th className="px-3 py-2 text-right">31–60 Days</th>
                  <th className="px-3 py-2 text-right">61–90 Days</th>
                  <th className="px-3 py-2 text-right">90+ Days</th>
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ageing?.items ?? []).map((row) => (
                  <tr key={row.customer_id}>
                    <td className="px-3 py-2 font-medium">{row.customer_name}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(row.current)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(row.days_1_30)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(row.days_31_60)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(row.days_61_90)}</td>
                    <td className="px-3 py-2 text-right text-rose-600">{formatCurrency(row.days_90_plus)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatCurrency(row.total)}</td>
                  </tr>
                ))}
                {ageing && (
                  <tr className="bg-indigo-50/70 font-bold text-slate-900">
                    <td className="px-3 py-2">Grand Total</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(ageing.grand_total.current)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(ageing.grand_total.days_1_30)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(ageing.grand_total.days_31_60)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(ageing.grand_total.days_61_90)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(ageing.grand_total.days_90_plus)}</td>
                    <td className="px-3 py-2 text-right">{formatCurrency(ageing.grand_total.total)}</td>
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
