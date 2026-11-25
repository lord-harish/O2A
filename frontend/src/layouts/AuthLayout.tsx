import { Outlet } from 'react-router-dom';
import { AuthShowcase } from '@/components/auth/AuthShowcase';

export function AuthLayout() {
  return (
    <div className="min-h-screen flex bg-slate-50">
      <AuthShowcase />

      <div className="flex-1 flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md">
          {/* Compact mobile brand header */}
          <div className="text-center mb-6 lg:hidden">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white font-bold text-lg shadow-sm mb-2.5">
              O2A
            </div>
            <h1 className="text-xl font-bold text-slate-900">Order to Audit</h1>
            <p className="text-xs text-slate-500 mt-0.5">From Order to Audit</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl shadow-slate-200/60 p-6 sm:p-8">
            <Outlet />
          </div>

          <p className="text-center text-xs text-slate-400 mt-6">
            O2A Manufacturing Suite · Protected by Firebase Authentication & RBAC
          </p>
        </div>
      </div>
    </div>
  );
}
