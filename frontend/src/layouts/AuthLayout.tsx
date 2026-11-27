import { Link, Outlet } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function AuthLayout() {
  return (
    <div className="o2a-auth-layout min-h-dvh bg-canvas px-5 py-8 sm:px-8 sm:py-10">
      <div className="absolute right-5 top-4 z-10 sm:right-8 sm:top-6">
        <ThemeToggle />
      </div>

      <main className="relative z-[1] mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col justify-center py-6 sm:min-h-[calc(100dvh-5rem)]">
        <div className="o2a-auth-brand mb-7 text-center">
          <div className="mx-auto w-[170px] rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
            <BrandLogo priority />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Manufacturing Operations and Financial Accounting
          </p>
        </div>

        <Outlet />

        <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>O2A Manufacturing Suite</span>
          <div className="flex items-center gap-3">
            <Link to="/terms" className="transition-colors hover:text-slate-800 hover:underline">
              Terms of Service
            </Link>
            <Link to="/privacy" className="transition-colors hover:text-slate-800 hover:underline">
              Privacy Policy
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
