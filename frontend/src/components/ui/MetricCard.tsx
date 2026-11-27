import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type MetricTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

interface MetricCardProps {
  label: string;
  value: string | number;
  context?: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  tone?: MetricTone;
  icon?: ReactNode;
  to?: string;
  footer?: ReactNode;
}

const ACCENT_TOP: Record<MetricTone, string> = {
  brand: 'border-t-2 border-t-brand-600',
  success: 'border-t-2 border-t-emerald-600',
  warning: 'border-t-2 border-t-amber-600',
  danger: 'border-t-2 border-t-red-600',
  neutral: 'border-t-2 border-t-slate-400',
};

const ICON_BG: Record<MetricTone, string> = {
  brand: 'bg-brand-50 text-brand-700 border-brand-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

const DELTA_CLS: Record<NonNullable<MetricCardProps['deltaTone']>, string> = {
  positive: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  negative: 'bg-red-50 text-red-800 border-red-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function MetricCard({
  label,
  value,
  context,
  delta,
  deltaTone = 'neutral',
  tone = 'brand',
  icon,
  to,
  footer,
}: MetricCardProps) {
  const inner = (
    <div
      className={`bg-white rounded-xl border border-slate-200/90 ${ACCENT_TOP[tone]} p-4 h-full flex flex-col justify-between shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[border-color,box-shadow,transform] duration-200 ${
        to ? 'hover:border-brand-300 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 cursor-pointer' : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {label}
          </span>
          {icon && (
            <span
              className={`w-7 h-7 rounded border flex items-center justify-center shrink-0 ${ICON_BG[tone]}`}
            >
              {icon}
            </span>
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-2 flex-wrap tabular-nums">
          <span className="text-2xl font-bold text-slate-900 tracking-tight">{value}</span>
          {delta && (
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[11px] font-semibold ${DELTA_CLS[deltaTone]}`}
            >
              {delta}
            </span>
          )}
        </div>

        {context && <p className="mt-1.5 text-xs text-slate-600 leading-snug">{context}</p>}
      </div>

      {footer && (
        <div className="mt-3 pt-2.5 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between gap-2">
          {footer}
        </div>
      )}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full">
        {inner}
      </Link>
    );
  }
  return inner;
}
