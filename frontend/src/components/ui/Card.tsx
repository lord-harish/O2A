import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
  noPadding?: boolean;
  icon?: ReactNode;
  footer?: ReactNode;
}

export function Card({
  title,
  subtitle,
  children,
  className = '',
  actions,
  noPadding = false,
  icon,
  footer,
}: CardProps) {
  return (
    <section
      className={`bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && <span className="text-slate-500 shrink-0">{icon}</span>}
            <div className="min-w-0">
              {title && (
                <h2 className="text-sm font-semibold text-slate-900 tracking-tight truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
      {footer && (
        <div className="px-5 py-2.5 border-t border-slate-200/80 bg-slate-50/60 text-xs text-slate-600">
          {footer}
        </div>
      )}
    </section>
  );
}
