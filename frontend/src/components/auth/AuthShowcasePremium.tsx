import { BrandLogo } from '@/components/BrandLogo';

export function AuthShowcasePremium() {
  return (
    <aside className="o2a-auth-showcase hidden lg:flex lg:w-[47%] text-slate-100 p-10 xl:p-12 flex-col justify-between overflow-hidden relative">
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="rounded-xl bg-white p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <BrandLogo compact priority />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-emerald-100">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
          </span>
          AUDIT-READY WORKSPACE
        </div>
      </div>

      <div className="relative z-10 space-y-8 my-8">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-200">
            Manufacturing control, without blind spots
          </p>
          <h1 className="max-w-xl text-3xl xl:text-[2.65rem] font-bold leading-[1.1] tracking-[-0.035em] text-white">
            Every transaction, traceable to the audit trail.
          </h1>
          <p className="max-w-lg text-sm text-slate-300 leading-relaxed">
            One operating system for orders, production, stock, GST, collections, and month-end close.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_24px_56px_rgba(0,0,0,0.18)] backdrop-blur-sm">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace preview</p>
              <p className="mt-1 text-sm font-semibold text-white">What your team keeps in view</p>
            </div>
            <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold tracking-wide text-emerald-200">
              O2A
            </span>
          </div>

          <div className="grid grid-cols-3 divide-x divide-white/10 rounded-xl border border-white/10 bg-slate-950/15">
            <div className="p-3.5">
              <p className="text-xl font-bold tabular-nums text-white">24</p>
              <p className="mt-1 text-[10px] leading-tight text-slate-400">Orders in review</p>
            </div>
            <div className="p-3.5">
              <p className="text-xl font-bold tabular-nums text-white">98.7<span className="text-xs">%</span></p>
              <p className="mt-1 text-[10px] leading-tight text-slate-400">Ledger matched</p>
            </div>
            <div className="p-3.5">
              <p className="text-xl font-bold tabular-nums text-amber-200">03</p>
              <p className="mt-1 text-[10px] leading-tight text-slate-400">Items need review</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-xs font-bold text-amber-200">01</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-100">Sales order verified</p>
                <p className="mt-0.5 text-[10px] text-slate-400">Inventory reservation confirmed</p>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-label="Complete" />
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-bold text-slate-200">02</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-100">Batch costing reconciled</p>
                <p className="mt-0.5 text-[10px] text-slate-400">Variance is within the configured threshold</p>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-label="Complete" />
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-bold text-slate-200">03</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-100">Month-end package</p>
                <p className="mt-0.5 text-[10px] text-slate-400">Audit-ready reports are prepared on demand</p>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" aria-label="Pending" />
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/10 pt-5 text-[11px] text-slate-400">
        <span>Role-based access</span>
        <span className="h-1 w-1 rounded-full bg-slate-500" aria-hidden="true" />
        <span>Ledger-verified inventory</span>
        <span className="h-1 w-1 rounded-full bg-slate-500" aria-hidden="true" />
        <span>Immutable audit trail</span>
      </div>
    </aside>
  );
}
