import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white font-bold text-lg shadow-sm mb-3">
            O2A
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Order to Audit</h1>
          <p className="text-sm text-slate-500 mt-1">From Order to Audit</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
