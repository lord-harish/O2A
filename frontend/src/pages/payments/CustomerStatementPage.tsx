import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, FileText } from 'lucide-react';
import { customerService } from '@/services/customer.service';
import { receivableService } from '@/services/finance.service';
import { formatCurrency, formatDate } from '@/utils/format';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export default function CustomerStatementPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [customerId, setCustomerId] = useState(searchParams.get('customerId') || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: customers } = useQuery({
    queryKey: ['customers-all-for-stmt'],
    queryFn: () => customerService.getAll({ page_size: 100 }),
  });

  const { data: statement, isLoading } = useQuery({
    queryKey: ['customer-statement', customerId, dateFrom, dateTo],
    queryFn: () =>
      receivableService.getStatement(customerId, {
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
    enabled: Boolean(customerId),
  });

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/receivables')}
          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <FileText className="w-6 h-6 text-indigo-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Statement</h1>
          <p className="text-xs text-slate-500">Chronological Debit / Credit ledger per customer</p>
        </div>
      </div>

      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Select
            label="Customer"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder="Select Customer"
            options={(customers?.items ?? []).map((c) => ({
              value: c.id,
              label: `${c.customer_code} — ${c.name}`,
            }))}
          />
          <Input label="Date From" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input label="Date To" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </Card>

      {isLoading && <LoadingSpinner message="Loading customer statement..." />}

      {statement && (
        <Card>
          <div className="flex flex-wrap justify-between items-center mb-4 gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{statement.customer_name}</h2>
              <p className="text-xs text-slate-500">
                Code: {statement.customer_code} · GSTIN: {statement.customer_gstin || 'Unregistered'}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Closing Balance</div>
              <div className="text-xl font-bold text-slate-900">
                {formatCurrency(statement.closing_balance)}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-b">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Document #</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-right">Debit</th>
                  <th className="px-3 py-2 text-right">Credit</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statement.entries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                      No transactions in this date range.
                    </td>
                  </tr>
                ) : (
                  statement.entries.map((entry, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">{formatDate(entry.date)}</td>
                      <td className="px-3 py-2 text-xs font-medium">{entry.document_type}</td>
                      <td className="px-3 py-2 font-medium text-indigo-600">{entry.document_number}</td>
                      <td className="px-3 py-2 text-slate-600">{entry.description}</td>
                      <td className="px-3 py-2 text-right">
                        {entry.debit > 0 ? formatCurrency(entry.debit) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right text-emerald-700">
                        {entry.credit > 0 ? formatCurrency(entry.credit) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{formatCurrency(entry.balance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
