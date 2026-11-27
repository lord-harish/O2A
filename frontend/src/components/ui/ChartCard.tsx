import type { ReactNode } from 'react';

interface LegendItem {
  label: string;
  colorClass: string;
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  legend?: LegendItem[];
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  footer?: ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  legend,
  actions,
  children,
  className = '',
  footer,
}: ChartCardProps) {
  return (
    <section className={`bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col ${className}`}>
      <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 tracking-tight">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {legend && legend.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
              {legend.map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-sm ${item.colorClass}`} aria-hidden="true" />
                  {item.label}
                </span>
              ))}
            </div>
          )}
          {actions}
        </div>
      </div>
      <div className="p-5 flex-1">{children}</div>
      {footer && (
        <div className="px-5 py-2.5 border-t border-slate-200/80 bg-slate-50/60 text-xs text-slate-600">
          {footer}
        </div>
      )}
    </section>
  );
}
