import { Link, Outlet } from 'react-router-dom';
import { AuthShowcase } from '@/components/auth/AuthShowcase';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function AuthLayout() {
  return (
    <div className="min-h-screen flex bg-[#F1F3F5]">
      <AuthShowcase />

      <div className="flex-1 flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12 relative">
        <div className="absolute top-4 right-5 sm:top-6 sm:right-8">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-md">
          {/* Compact mobile brand header */}
          <div className="text-center mb-6 lg:hidden">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded bg-brand-600 text-white font-bold text-sm tracking-wider mb-2">
              O2A
            </div>
            <h1 className="text-lg font-bold text-slate-900">Order to Audit</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manufacturing Operations and Financial Accounting
            </p>
          </div>

          <div className="bg-white rounded-md border border-slate-300 p-6 sm:p-8">
            <Outlet />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>O2A Manufacturing Suite</span>
            <div className="flex items-center gap-3">
              <Link to="/terms" className="hover:text-slate-800 hover:underline">
                Terms of Service
              </Link>
              <Link to="/privacy" className="hover:text-slate-800 hover:underline">
                Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
