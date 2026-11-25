import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Settings } from 'lucide-react';
import { settingsService } from '@/services/sales.service';
import { useToast } from '@/contexts/ToastContext';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export default function CompanySettingsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['company-settings'],
    queryFn: settingsService.getCompany,
  });

  const [companyName, setCompanyName] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyState, setCompanyState] = useState('');
  const [companyStateCode, setCompanyStateCode] = useState('');
  const [companyGstin, setCompanyGstin] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [financialYear, setFinancialYear] = useState('2026-27');
  const [varianceTolerance, setVarianceTolerance] = useState('3');
  const [paymentTermsDays, setPaymentTermsDays] = useState('30');

  useEffect(() => {
    if (data) {
      setCompanyName(data.company_name);
      setCompanyAddress(data.company_address ?? '');
      setCompanyState(data.company_state);
      setCompanyStateCode(data.company_state_code ?? '');
      setCompanyGstin(data.company_gstin ?? '');
      setInvoicePrefix(data.invoice_prefix);
      setFinancialYear(data.financial_year);
      setVarianceTolerance(String(data.production_variance_tolerance ?? 3));
      setPaymentTermsDays(String(data.default_payment_terms_days ?? 30));
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      settingsService.updateCompany({
        company_name: companyName,
        company_address: companyAddress || null,
        company_state: companyState,
        company_state_code: companyStateCode || null,
        company_gstin: companyGstin || null,
        invoice_prefix: invoicePrefix,
        financial_year: financialYear,
        production_variance_tolerance: Number(varianceTolerance) || 3,
        default_payment_terms_days: Number(paymentTermsDays) || 30,
      }),
    onSuccess: () => {
      toast.success('Company GST settings updated');
      queryClient.invalidateQueries({ queryKey: ['company-settings'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save settings')),
  });

  if (isLoading) return <LoadingSpinner message="Loading company GST settings..." />;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-2.5">
        <Settings className="w-6 h-6 text-indigo-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Company & GST Configuration</h1>
          <p className="text-xs text-slate-500">
            Determines intra-state (CGST + SGST) vs inter-state (IGST) supply and invoice numbering
          </p>
        </div>
      </div>

      <Card>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Input
                label="Company Legal Name *"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Registered Address
              </label>
              <textarea
                rows={2}
                value={companyAddress}
                onChange={(e) => setCompanyAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <Input
              label="Factory / Company State *"
              required
              value={companyState}
              onChange={(e) => setCompanyState(e.target.value)}
            />
            <Input
              label="State Code"
              value={companyStateCode}
              onChange={(e) => setCompanyStateCode(e.target.value)}
            />
            <Input
              label="Company GSTIN"
              value={companyGstin}
              onChange={(e) => setCompanyGstin(e.target.value)}
            />
            <Input
              label="Invoice Prefix *"
              required
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
            />
            <Input
              label="Financial Year *"
              required
              value={financialYear}
              onChange={(e) => setFinancialYear(e.target.value)}
            />
            <Input
              label="Production Variance Tolerance (%) *"
              type="number"
              step="0.1"
              min="0"
              max="100"
              required
              value={varianceTolerance}
              onChange={(e) => setVarianceTolerance(e.target.value)}
            />
            <Input
              label="Default Invoice Payment Terms (Days) *"
              type="number"
              step="1"
              min="0"
              max="365"
              required
              value={paymentTermsDays}
              onChange={(e) => setPaymentTermsDays(e.target.value)}
            />
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <Button type="submit" loading={mutation.isPending}>
              Save GST Settings
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
