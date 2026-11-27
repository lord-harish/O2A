import type { ReactNode } from 'react';

interface FormSectionProps {
  title: string;
  description?: string;
  step?: string | number;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FormSection({
  title,
  description,
  step,
  actions,
  children,
  className = '',
}: FormSectionProps) {
  return (
    <section className={`bg-white rounded-md border border-slate-300/80 overflow-hidden ${className}`}>
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {step !== undefined && (
            <span className="w-6 h-6 rounded bg-brand-600 text-white text-xs font-bold flex items-center justify-center shrink-0 font-mono">
              {step}
            </span>
          )}
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
