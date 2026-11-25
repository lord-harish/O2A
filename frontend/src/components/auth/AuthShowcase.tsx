export function AuthShowcase() {
  return (
    <div className="hidden lg:flex lg:w-[44%] bg-[#162C49] text-slate-100 p-10 xl:p-12 flex-col justify-between border-r border-slate-800">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded bg-white text-[#162C49] font-bold text-sm flex items-center justify-center tracking-wider">
          O2A
        </div>
        <div>
          <div className="text-base font-bold tracking-tight text-white">Order to Audit</div>
          <div className="text-xs text-slate-300">Manufacturing & Accounting ERP</div>
        </div>
      </div>

      <div className="space-y-6 my-8">
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-300">
            Enterprise Operations Control
          </p>
          <h1 className="text-2xl xl:text-3xl font-bold leading-snug text-white">
            Operational ledger from customer order to monthly audit.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Integrated sales orders, GST invoicing, finished-goods dispatch, raw material
            purchases, versioned bills of materials, batch costing, and accounts receivable.
          </p>
        </div>

        <div className="space-y-3 border-t border-slate-700/80 pt-5">
          <div className="rounded bg-[#1E3A5F] border border-slate-600/60 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Order to Collection Loop
            </div>
            <p className="text-xs text-slate-100 font-medium leading-relaxed">
              Salesman Order -&gt; Admin Approval -&gt; GST Invoice -&gt; Dispatch (-FG Stock) -&gt; Payment Allocation -&gt; Ageing
            </p>
          </div>

          <div className="rounded bg-[#1E3A5F] border border-slate-600/60 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Procurement to Costing Loop
            </div>
            <p className="text-xs text-slate-100 font-medium leading-relaxed">
              Purchase Receipt -&gt; Versioned BOM -&gt; Production Run -&gt; Variance Check -&gt; Weighted Average Costing
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-4 border-t border-slate-700/80">
        <span>Role-Based Access Control</span>
        <span className="text-slate-500">|</span>
        <span>Ledger-Verified Inventory</span>
        <span className="text-slate-500">|</span>
        <span>Immutable Audit Trail</span>
      </div>
    </div>
  );
}
