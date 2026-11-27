import type { ReactNode } from 'react';

export interface SummaryLine {
  label: string;
  value: ReactNode;
  emphasize?: boolean;
  tone?: 'default' | 'brand' | 'success' | 'danger';
}

interface SummaryPanelProps {
  title: string;
  subtitle?: string;
  lines: SummaryLine[];
  footer?: ReactNode;
  className?: string;
}

const TONE_CLS: Record<NonNullable<SummaryLine['tone']>, string> = {
  default: 'text-slate-900',
  brand: 'text-brand-600',
  success: 'text-emerald-700',
  danger: 'text-red-700',
};

export function SummaryPanel({
  title,
  subtitle,
  lines,
  footer,
  className = '',
}: SummaryPanelProps) {
  return (
    <aside className={`bg-white rounded-md border border-slate-300/80 overflow-hidden ${className}`}>
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      <div className="p-5 space-y-2.5 text-sm tabular-nums">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={`flex items-center justify-between gap-4 ${
              line.emphasize ? 'pt-2.5 mt-1 border-t border-slate-200 text-base font-bold' : ''
            }`}
          >
            <span className={line.emphasize ? 'text-slate-900' : 'text-slate-600'}>{line.label}</span>
            <span className={`font-semibold ${TONE_CLS[line.tone ?? 'default']}`}>{line.value}</span>
          </div>
        ))}
      </div>
      {footer && (
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70">{footer}</div>
      )}
    </aside>
  );
}
