import { ArrowRight, ClipboardCheck, Factory, ShieldCheck, TrendingUp } from 'lucide-react';

export function AuthShowcase() {
  return (
    <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-900 text-white p-10 xl:p-12 flex-col justify-between">
      {/* Decorative subtle background glow & grid */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />

      {/* Brand Header */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-indigo-500 text-white font-bold text-base flex items-center justify-center shadow-lg shadow-indigo-950/50 ring-1 ring-white/20">
          O2A
        </div>
        <div>
          <div className="text-lg font-bold tracking-tight">Order to Audit</div>
          <div className="text-xs text-indigo-200/80">From Order to Audit</div>
        </div>
      </div>

      {/* Main Value Proposition + Workflow Cards */}
      <div className="relative z-10 space-y-6 my-8">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-indigo-100 ring-1 ring-white/15">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Manufacturing ERP Platform
          </span>
          <h1 className="text-3xl xl:text-4xl font-bold leading-tight tracking-tight">
            Unified control from field order to financial audit.
          </h1>
          <p className="text-sm text-indigo-100/80 leading-relaxed max-w-md">
            Built for packaged-food manufacturers to connect sales orders, versioned
            recipes, raw & packaging materials, and audit-ready compliance.
          </p>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-200 mb-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Sales-to-Receivable Flow
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/90 font-medium">
              <span>Salesman Order</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
              <span>Admin Approval</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
              <span>GST Invoice</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
              <span>Dispatch</span>
            </div>
          </div>

          <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-200 mb-2">
              <Factory className="w-4 h-4 text-amber-300" />
              Purchase-to-Costing Flow
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/90 font-medium">
              <span>Raw Materials</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
              <span>Versioned BOM</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
              <span>Production</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-300" />
              <span>Audit Trail</span>
            </div>
          </div>
        </div>
      </div>

      {/* Trust Footer */}
      <div className="relative z-10 flex flex-wrap items-center gap-4 text-xs text-indigo-200/80 pt-4 border-t border-white/10">
        <span className="inline-flex items-center gap-1.5">
          <ClipboardCheck className="w-4 h-4 text-emerald-400" />
          Firebase Auth Verified
        </span>
        <span>•</span>
        <span>6 Role Access Tiers</span>
        <span>•</span>
        <span>Immutable Audit Logs</span>
      </div>
    </div>
  );
}
