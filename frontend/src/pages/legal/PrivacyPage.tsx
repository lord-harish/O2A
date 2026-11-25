import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F1F3F5] py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-md border border-slate-300 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              O2A Operations Suite
            </p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Privacy Policy</h1>
            <p className="text-xs text-slate-500 mt-1">
              Template Privacy Notice - Pending Organization Legal Review
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              to="/login"
              className="px-3.5 py-2 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to Sign In
            </Link>
          </div>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-semibold text-slate-900">1. Operational Data Collected</h2>
          <p>
            The application stores user account identifiers (name, work email, optional phone, and
            role assignments) alongside operational business records including customer master
            entries, GST numbers, purchase receipts, manufacturing logs, and payment allocations.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-semibold text-slate-900">2. Authentication and Audit Logging</h2>
          <p>
            Sign-in events, bearer token verification, and transactional state changes (such as
            invoice posting, stock movement creation, and payment allocation) are logged with
            timestamps and actor identifiers to support internal financial auditability.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-semibold text-slate-900">3. Data Access and Retention</h2>
          <p>
            Access to records is restricted by backend role-based authorization checks. Administrators
            manage user activation status, and financial or stock ledger documents are retained
            rather than physically deleted so historical audit trails remain intact.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-semibold text-slate-900">4. Notice Status</h2>
          <p>
            This document serves as a structured placeholder for internal deployment review. Formal
            statutory disclosures and data controller contact details should be inserted by the
            deploying business prior to live use.
          </p>
        </section>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <Link to="/terms" className="text-brand-600 hover:underline font-medium">
            Read Terms of Service
          </Link>
          <span>O2A Internal Enterprise Documentation</span>
        </div>
      </div>
    </div>
  );
}
