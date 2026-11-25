import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { customerService } from '@/services/customer.service';
import { receivableService } from '@/services/finance.service';
import { formatCurrency, formatDate } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChevronLeftIcon } from '@/components/ui/Icons';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Skeleton';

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
      <div className="flex items-center gap-3 pb-4 border-b border-slate-300/80">
        <Button variant="secondary" size="sm" onClick={() => navigate('/receivables')}>
          <ChevronLeftIcon className="w-4 h-4" />
          Back
        </Button>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Customer Statement</h1>
          <p className="text-xs text-slate-600 mt-0.5">Chronological Debit and Credit account ledger</p>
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
              label: `${c.customer_code} - ${c.name}`,
            }))}
          />
          <Input label="Date From" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <Input label="Date To" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </Card>

      {isLoading && <TableSkeleton columns={7} rows={5} />}

      {statement && (
        <Card noPadding>
          <div className="flex flex-wrap justify-between items-center px-5 py-4 border-b border-slate-200 bg-slate-50 gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{statement.customer_name}</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Code: <span className="font-mono">{statement.customer_code}</span> | GSTIN:{' '}
                <span className="font-mono">{statement.customer_gstin || 'Unregistered'}</span>
              </p>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Closing Balance</div>
              <div className="text-xl font-bold text-slate-900">
                {formatCurrency(statement.closing_balance)}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left tabular-nums">
              <thead className="text-[11px] uppercase text-slate-600 bg-slate-100 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Document #</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5 text-right">Debit</th>
                  <th className="px-4 py-2.5 text-right">Credit</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {statement.entries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No transactions recorded for this customer in the selected period.
                    </td>
                  </tr>
                ) : (
                  statement.entries.map((entry, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5">{formatDate(entry.date)}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{entry.document_type}</td>
                      <td className="px-4 py-2.5 font-mono font-medium text-brand-600">{entry.document_number}</td>
                      <td className="px-4 py-2.5 text-slate-700">{entry.description}</td>
                      <td className="px-4 py-2.5 text-right">
                        {entry.debit > 0 ? formatCurrency(entry.debit) : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-emerald-800">
                        {entry.credit > 0 ? formatCurrency(entry.credit) : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(entry.balance)}</td>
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
